import type { NextRequest } from "next/server";
import { SOURCE_COOKIE, parseSource, sourceFromRequest } from "@/lib/source";

/**
 * Owner analytics, recorded from the proxy in the background:
 * - visits to public pages, counted per day, page and source (nothing about the visitor is kept);
 * - when signed-in people use the app, at most once an hour each.
 */

/** Remembers the hour someone was last marked active, so it's written at most once an hour. */
export const SEEN_COOKIE = "seen";
export const hourStamp = (d = new Date()) => d.toISOString().slice(0, 13);

/** Public pages worth counting, grouped so each gift, recipe or invite link isn't its own row. */
export function countedPath(path: string): string | null {
  if (path === "/" || path === "/welcome") return "/welcome";
  if (path === "/login" || path === "/terms" || path === "/privacy") return path;
  for (const prefix of ["/gift/", "/r/", "/join/"]) {
    // Not the shared recipe's /save step, which only redirects.
    if (path.startsWith(prefix) && !path.endsWith("/save")) return prefix.slice(0, -1);
  }
  return null;
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless|lighthouse|curl|wget|python|okhttp/i;

/**
 * A real page load by a browser: not a background prefetch, an in-app data request, or a bot or
 * link preview. Next.js hides its own prefetch markers from the proxy, so this relies on the
 * browser's Sec-Fetch-Dest header, which is "document" only when a page is actually opened.
 */
export function isPageLoad(request: NextRequest): boolean {
  if (request.method !== "GET") return false;
  const h = request.headers;
  if (h.get("sec-fetch-dest") !== "document") return false;
  if (/prefetch/i.test(h.get("purpose") ?? "") || /prefetch/i.test(h.get("sec-purpose") ?? "")) return false;
  return !BOT.test(h.get("user-agent") ?? "");
}

/** Where a visit came from: its ad tags, the site that linked here, an earlier tagged visit, or "direct". */
export function visitSource(request: NextRequest): string {
  const fresh = sourceFromRequest(request.nextUrl, request.headers.get("referer"), request.nextUrl.hostname);
  const earlier = parseSource(request.cookies.get(SOURCE_COOKIE)?.value);
  const s = fresh ?? earlier;
  return (s?.source ?? s?.ref ?? "direct").toLowerCase();
}

/** Adds one to today's count for this page and source. Needs the service role key; skipped without it. */
export async function logVisit(path: string, source: string): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  try {
    await fetch(`${url}/rest/v1/rpc/log_page_visit`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_path: path, p_source: source }),
    });
  } catch {
    // Analytics must never break a page.
  }
}
