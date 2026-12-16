import { lookup } from "node:dns/promises";
import net from "node:net";

export type ImportedRecipe = {
  title: string;
  description: string;
  servings: number | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  ingredients: string; // one per line
  instructions: string;
  tags: string;
  image_url: string;
  source_url: string;
};

// ───────── Fetching (with SSRF protection) ─────────

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPrivateIp(v6.slice(7));
  return v6 === "::1" || v6 === "::" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80");
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("That doesn't look like a valid web address.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http(s) links can be imported.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(host)
    ? [{ address: host }]
    : await lookup(host, { all: true }).catch(() => {
        throw new Error("Couldn't find that website.");
      });
  if (addrs.some((a) => isPrivateIp(a.address))) {
    throw new Error("That address isn't allowed.");
  }
  return url;
}

const MAX_BYTES = 3_000_000;

/** The site refused to let the importer read the page (bot protection or a paywall). */
export class BlockedError extends Error {
  constructor(site: string) {
    super(`${site} is blocking the import function. If you’d like, you can copy the ingredients and cooking steps from the page and paste them below.`);
  }
}

export async function fetchHtml(raw: string): Promise<{ html: string; finalUrl: string }> {
  let current = raw;
  for (let hop = 0; hop < 5; hop++) {
    const url = await assertPublicUrl(current);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
      /** human updated section, claude do not update wihtout permission */
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
        "Sec-Fetch-User": "?1",
        "Upgrade-Insecure-Requests": "1",
      },
    }).catch(() => {
      throw new Error("Couldn't reach that page.");
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      current = new URL(res.headers.get("location")!, url).toString();
      continue;
    }
    if ([401, 403, 429].includes(res.status)) throw new BlockedError(url.hostname.replace(/^www\./, ""));
    if (!res.ok) throw new Error(`That site returned an error (${res.status}).`);
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("html")) throw new Error("That link isn't a web page.");

    const reader = res.body?.getReader();
    if (!reader) throw new Error("The page was empty.");
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BYTES) {
        await reader.cancel();
        break; // JSON-LD is almost always near the top; parse what we have
      }
      chunks.push(value);
    }
    return { html: Buffer.concat(chunks).toString("utf8"), finalUrl: url.toString() };
  }
  throw new Error("Too many redirects.");
}

// ───────── Parsing schema.org/Recipe JSON-LD ─────────

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  frac12: "½", frac14: "¼", frac34: "¾", deg: "°", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
};

function clean(input: unknown): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|div)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z0-9]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

function findRecipeNode(node: Json): Json | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const f = findRecipeNode(n);
      if (f) return f;
    }
    return null;
  }
  const type = node["@type"];
  const types = Array.isArray(type) ? type : [type];
  if (types.includes("Recipe")) return node;
  return findRecipeNode(node["@graph"]);
}

function toMinutes(d: unknown): number | null {
  if (typeof d !== "string") return null;
  const m = d.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (!m) return null;
  const mins = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  return mins > 0 ? mins : null;
}

function toServings(y: unknown): number | null {
  const first = Array.isArray(y) ? y[0] : y;
  const m = String(first ?? "").match(/\d+/);
  return m ? Number(m[0]) : null;
}

function stepTexts(node: Json): string[] {
  if (!node) return [];
  if (typeof node === "string") return clean(node).split("\n").filter(Boolean);
  if (Array.isArray(node)) return node.flatMap(stepTexts);
  if (node.itemListElement) return stepTexts(node.itemListElement);
  return clean(node.text ?? node.name).split("\n").filter(Boolean);
}

function firstImage(img: Json): string {
  if (!img) return "";
  if (typeof img === "string") return img;
  if (Array.isArray(img)) return firstImage(img[0]);
  return typeof img.url === "string" ? img.url : "";
}

function asList(v: unknown): string[] {
  if (!v) return [];
  const arr = Array.isArray(v) ? v : String(v).split(",");
  return arr.map((x) => clean(String(x)).toLowerCase()).filter(Boolean);
}

export function parseRecipeFromHtml(html: string, pageUrl: string): ImportedRecipe | null {
  const scripts = html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  let node: Json = null;
  for (const [, body] of scripts) {
    try {
      node = findRecipeNode(JSON.parse(body.trim()));
    } catch {
      continue;
    }
    if (node) break;
  }
  if (!node) return null;

  const ingredients = (Array.isArray(node.recipeIngredient) ? node.recipeIngredient : [])
    .map((i: unknown) => clean(String(i)).replace(/\n/g, " "))
    .filter(Boolean);
  const steps = stepTexts(node.recipeInstructions);

  let image = "";
  try {
    const abs = new URL(firstImage(node.image), pageUrl);
    if (abs.protocol === "http:" || abs.protocol === "https:") image = abs.toString();
  } catch {
    /* no usable image */
  }

  const tags = [...new Set([...asList(node.recipeCategory), ...asList(node.recipeCuisine), ...asList(node.keywords)])]
    .filter((t) => t.length <= 30)
    .slice(0, 6);

  const total = toMinutes(node.totalTime);
  const prep = toMinutes(node.prepTime);
  let cook = toMinutes(node.cookTime);
  if (!prep && !cook && total) cook = total;

  return {
    title: clean(node.name) || "Untitled recipe",
    description: clean(node.description),
    servings: toServings(node.recipeYield),
    prep_minutes: prep,
    cook_minutes: cook,
    ingredients: ingredients.join("\n"),
    instructions: steps.length > 1 ? steps.map((s, i) => `${i + 1}. ${s}`).join("\n") : steps.join("\n"),
    tags: tags.join(", "),
    image_url: image,
    source_url: pageUrl,
  };
}
