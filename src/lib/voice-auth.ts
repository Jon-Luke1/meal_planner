import { createHash, randomBytes, timingSafeEqual } from "crypto";

/**
 * Account linking for Alexa (OAuth 2.0 authorization code grant). The client id and secret are
 * values you make up and enter both in the Alexa developer console and in Vercel.
 */
export const ALEXA = {
  clientId: () => process.env.ALEXA_CLIENT_ID ?? "",
  clientSecret: () => process.env.ALEXA_CLIENT_SECRET ?? "",
  /** Access tokens last 30 days; Alexa renews them with the refresh token on its own. */
  accessSeconds: 30 * 86_400,
};

/** Amazon's account-linking return addresses (US, Europe, Japan). */
const AMAZON_REDIRECT = /^https:\/\/(pitangui\.amazon\.com|layla\.amazon\.com|alexa\.amazon\.co\.jp)\/api\/skill\/link\/[A-Za-z0-9]+$/;
export const isAmazonRedirect = (uri: string | null | undefined): uri is string => !!uri && AMAZON_REDIRECT.test(uri);

export const newSecret = () => randomBytes(32).toString("base64url");
export const hashSecret = (s: string) => createHash("sha256").update(s).digest("hex");

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Whether the request carries our Alexa client id and secret (HTTP Basic, or in the form body). */
export function isAlexaClient(authorization: string | null, form: URLSearchParams): boolean {
  const id = ALEXA.clientId(), secret = ALEXA.clientSecret();
  if (!id || !secret) return false;
  let gotId = form.get("client_id") ?? "", gotSecret = form.get("client_secret") ?? "";
  if (authorization?.startsWith("Basic ")) {
    const decoded = Buffer.from(authorization.slice(6), "base64").toString();
    const i = decoded.indexOf(":");
    if (i > 0) {
      gotId = decodeURIComponent(decoded.slice(0, i));
      gotSecret = decodeURIComponent(decoded.slice(i + 1));
    }
  }
  return same(gotId, id) && same(gotSecret, secret);
}
