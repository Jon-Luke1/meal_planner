/**
 * Kroger Public API client (developer.kroger.com): store search, product search and add-to-cart.
 * Server-only. Needs KROGER_CLIENT_ID and KROGER_CLIENT_SECRET.
 *
 * - Store and product search use an app token (client-credentials grant, scope product.compact).
 * - Adding to cart uses the shopper's own token (authorization-code grant, scope cart.basic:write).
 */

const API = "https://api.kroger.com/v1";
export const KROGER_SCOPES = "cart.basic:write product.compact";

export class KrogerError extends Error {
  constructor(message: string, public status = 0) {
    super(message);
  }
}

export function krogerConfigured(): boolean {
  return Boolean(process.env.KROGER_CLIENT_ID && process.env.KROGER_CLIENT_SECRET);
}

function basicAuth(): string {
  const id = process.env.KROGER_CLIENT_ID;
  const secret = process.env.KROGER_CLIENT_SECRET;
  if (!id || !secret) throw new KrogerError("Kroger isn't set up yet (KROGER_CLIENT_ID / KROGER_CLIENT_SECRET missing).");
  return `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`;
}

// ───────── OAuth ─────────

/** Must match a Redirect URI registered on the Kroger developer app, e.g. https://groceries.cooking/api/kroger/callback */
export const krogerRedirectUri = (origin: string) =>
  process.env.KROGER_REDIRECT_URI ?? `${origin}/api/kroger/callback`;

export function authorizeUrl(redirectUri: string, state: string): string {
  const q = new URLSearchParams({
    scope: KROGER_SCOPES,
    response_type: "code",
    client_id: process.env.KROGER_CLIENT_ID ?? "",
    redirect_uri: redirectUri,
    state,
  });
  return `${API}/connect/oauth2/authorize?${q}`;
}

export type Tokens = { access_token: string; refresh_token?: string; expires_in: number };

async function tokenRequest(body: Record<string, string>): Promise<Tokens> {
  const res = await fetch(`${API}/connect/oauth2/token`, {
    method: "POST",
    headers: { Authorization: basicAuth(), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  if (!res.ok) throw new KrogerError(`Kroger sign-in failed (${res.status}).`, res.status);
  return res.json();
}

export const exchangeCode = (code: string, redirectUri: string) =>
  tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri });

export const refreshTokens = (refreshToken: string) =>
  tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken });

// App token for search, cached in memory until shortly before it expires.
let appToken: { token: string; expires: number } | null = null;

async function getAppToken(): Promise<string> {
  if (appToken && appToken.expires > Date.now() + 60_000) return appToken.token;
  const t = await tokenRequest({ grant_type: "client_credentials", scope: "product.compact" });
  appToken = { token: t.access_token, expires: Date.now() + t.expires_in * 1000 };
  return t.access_token;
}

async function api<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json", ...init?.headers },
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  if (res.status === 401) throw new KrogerError("Your Kroger sign-in expired. Connect again.", 401);
  if (res.status === 429) throw new KrogerError("Kroger is busy right now. Try again in a minute.", 429);
  if (!res.ok) throw new KrogerError(`Kroger request failed (${res.status}).`, res.status);
  return res.status === 204 ? (undefined as T) : res.json();
}

// ───────── Stores ─────────

export type KrogerStore = { locationId: string; name: string; chain: string; address: string };

type LocationsResponse = {
  data?: {
    locationId: string;
    name: string;
    chain?: string;
    address?: { addressLine1?: string; city?: string; state?: string; zipCode?: string };
  }[];
};

export async function searchStores(zip: string): Promise<KrogerStore[]> {
  const q = new URLSearchParams({ "filter.zipCode.near": zip, "filter.limit": "10" });
  const data = await api<LocationsResponse>(`/locations?${q}`, await getAppToken());
  return (data.data ?? []).map((l) => ({
    locationId: l.locationId,
    name: l.name,
    chain: l.chain ?? "",
    address: [l.address?.addressLine1, l.address?.city, l.address?.state].filter(Boolean).join(", "),
  }));
}

// ───────── Products ─────────

export type KrogerProduct = {
  upc: string;
  description: string;
  brand: string;
  size: string;
  imageUrl: string | null;
  price: number | null; // promo price when on sale
  regularPrice: number | null;
  pickup: boolean;
};

type ProductsResponse = {
  data?: {
    upc: string;
    description?: string;
    brand?: string;
    images?: { perspective?: string; featured?: boolean; sizes?: { size?: string; url?: string }[] }[];
    items?: {
      size?: string;
      price?: { regular?: number; promo?: number };
      fulfillment?: { curbside?: boolean; delivery?: boolean; inStore?: boolean };
    }[];
  }[];
};

function image(images: NonNullable<ProductsResponse["data"]>[number]["images"]): string | null {
  const img = images?.find((i) => i.featured) ?? images?.find((i) => i.perspective === "front") ?? images?.[0];
  const sizes = img?.sizes ?? [];
  return (sizes.find((s) => s.size === "medium") ?? sizes.find((s) => s.size === "small") ?? sizes[0])?.url ?? null;
}

export async function searchProducts(term: string, locationId: string, limit = 6): Promise<KrogerProduct[]> {
  const q = new URLSearchParams({ "filter.term": term.slice(0, 100), "filter.locationId": locationId, "filter.limit": String(limit) });
  const data = await api<ProductsResponse>(`/products?${q}`, await getAppToken());
  return (data.data ?? []).map((p) => {
    const item = p.items?.[0];
    const promo = item?.price?.promo || null;
    const regular = item?.price?.regular || null;
    return {
      upc: p.upc,
      description: p.description ?? "",
      brand: p.brand ?? "",
      size: item?.size ?? "",
      imageUrl: image(p.images),
      price: promo ?? regular,
      regularPrice: regular,
      pickup: item?.fulfillment?.curbside ?? true,
    };
  });
}

// ───────── Cart ─────────

export type CartItem = { upc: string; quantity: number };

export async function addToCart(userToken: string, items: CartItem[], modality: "PICKUP" | "DELIVERY" = "PICKUP") {
  await api<void>("/cart/add", userToken, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: items.map((i) => ({ upc: i.upc, quantity: i.quantity, modality })) }),
  });
}
