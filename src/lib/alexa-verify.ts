import { X509Certificate, verify as verifySignature } from "crypto";
import { rootCertificates } from "tls";
import path from "path";

/**
 * Checks that a request really came from Alexa, as Amazon requires: the signing certificate is
 * Amazon's (fetched only from Amazon's own address, valid now, for echo-api.amazon.com, and chained
 * to a trusted root), the body's signature matches, and the timestamp is under 150 seconds old.
 */
const certCache = new Map<string, { certs: X509Certificate[]; at: number }>();
let roots: X509Certificate[] | null = null;

export function isAmazonCertUrl(raw: string | null): raw is string {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return (
      u.protocol.toLowerCase() === "https:" &&
      u.hostname.toLowerCase() === "s3.amazonaws.com" &&
      (u.port === "" || u.port === "443") &&
      path.posix.normalize(u.pathname).startsWith("/echo.api/")
    );
  } catch {
    return false;
  }
}

async function chain(url: string): Promise<X509Certificate[]> {
  const hit = certCache.get(url);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.certs;
  const pem = await (await fetch(url, { signal: AbortSignal.timeout(5000) })).text();
  const certs = (pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) ?? []).map((p) => new X509Certificate(p));
  certCache.set(url, { certs, at: Date.now() });
  return certs;
}

export function chainIsTrusted(certs: X509Certificate[], now = new Date()): boolean {
  if (!certs.length) return false;
  const leaf = certs[0];
  if (new Date(leaf.validFrom) > now || new Date(leaf.validTo) < now) return false;
  if (!(leaf.subjectAltName ?? "").split(/,\s*/).includes("DNS:echo-api.amazon.com")) return false;
  roots ??= rootCertificates.map((p) => new X509Certificate(p));
  const trusted = new Set(roots.map((r) => r.fingerprint256));
  // Walk up from Amazon's certificate; each link must be signed by the next. Done as soon as we
  // reach (or are signed by) a root this server trusts. Amazon's chain also carries an older
  // cross-signed root that newer systems no longer ship, so we can stop before it.
  for (let i = 0; i < certs.length; i++) {
    const c = certs[i];
    if (i > 0 && trusted.has(c.fingerprint256)) return true;
    if (roots.some((r) => c.checkIssued(r) && c.verify(r.publicKey))) return true;
    const next = certs[i + 1];
    if (!next || !c.checkIssued(next) || !c.verify(next.publicKey)) return false;
  }
  return false;
}

export async function isFromAlexa(rawBody: string, headers: Headers, timestamp: string | undefined): Promise<boolean> {
  const t = timestamp ? Date.parse(timestamp) : NaN;
  if (!Number.isFinite(t) || Math.abs(Date.now() - t) > 150_000) return false;
  const url = headers.get("signaturecertchainurl");
  const sig = headers.get("signature-256");
  if (!isAmazonCertUrl(url) || !sig) return false;
  try {
    const certs = await chain(url);
    if (!chainIsTrusted(certs)) return false;
    return verifySignature("sha256", Buffer.from(rawBody), certs[0].publicKey, Buffer.from(sig, "base64"));
  } catch {
    return false;
  }
}
