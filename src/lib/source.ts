/**
 * Sign-up source tracking: where a new household came from (an ad's utm_* tags, a Google Ads
 * click, or another website that linked here). Captured on the first visit, kept in a cookie
 * and in the new user's account details, and saved on the household when it's created.
 * Nothing is sent to Google or any other service.
 */

export const SOURCE_COOKIE = "signup_src";
export const SOURCE_MAX_AGE = 30 * 86_400;

export type SignupSource = {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
  /** The visit came from a Google Ads click (auto-tagging). The click id itself isn't kept. */
  gclid?: boolean;
  /** Host of the site that linked here, when there were no utm tags. */
  ref?: string;
  /** First page they landed on. */
  landing?: string;
  at?: string;
};

const clip = (v: string | null | undefined) => (v ? v.trim().slice(0, 100) || undefined : undefined);

/** The source of a first visit, or null when it carries no tags and no outside referrer. */
export function sourceFromRequest(url: URL, referer: string | null, ownHost: string): SignupSource | null {
  const p = url.searchParams;
  const gclid = p.has("gclid") || p.has("gbraid") || p.has("wbraid");
  const tagged: SignupSource = {
    source: clip(p.get("utm_source")) ?? (gclid ? "google" : undefined),
    medium: clip(p.get("utm_medium")) ?? (gclid ? "cpc" : undefined),
    campaign: clip(p.get("utm_campaign")),
    term: clip(p.get("utm_term")),
    content: clip(p.get("utm_content")),
    gclid: gclid || undefined,
  };
  let ref: string | undefined;
  if (!tagged.source && referer) {
    try {
      const host = new URL(referer).hostname.replace(/^www\./, "");
      if (host && host !== ownHost.replace(/^www\./, "")) ref = clip(host);
    } catch {}
  }
  if (!tagged.source && !ref) return null;
  return { ...tagged, ref, landing: clip(url.pathname), at: new Date().toISOString() };
}

/** Read a source back from the cookie or the account details; anything unexpected is dropped. */
export function parseSource(raw: unknown): SignupSource | null {
  let v = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const s = (k: string) => (typeof o[k] === "string" ? clip(o[k] as string) : undefined);
  const out: SignupSource = {
    source: s("source"), medium: s("medium"), campaign: s("campaign"), term: s("term"),
    content: s("content"), gclid: o.gclid === true || undefined, ref: s("ref"), landing: s("landing"), at: s("at"),
  };
  return out.source || out.ref ? JSON.parse(JSON.stringify(out)) : null;
}
