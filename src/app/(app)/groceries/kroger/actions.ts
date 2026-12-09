"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { KrogerError, addToCart, searchProducts, searchStores, type CartItem, type KrogerProduct, type KrogerStore } from "@/lib/kroger";
import { getKrogerAccount, userToken } from "@/lib/kroger-account";

type Fail = { ok: false; error: string; reconnect?: boolean };
const fail = (e: unknown): Fail =>
  e instanceof KrogerError
    ? { ok: false, error: e.message, reconnect: e.status === 401 }
    : { ok: false, error: "Something went wrong talking to Kroger. Try again." };

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims.sub ?? null };
}

export async function findStores(zip: string): Promise<{ ok: true; stores: KrogerStore[] } | Fail> {
  if (!/^\d{5}$/.test(zip.trim())) return { ok: false, error: "Enter a 5-digit ZIP code." };
  try {
    return { ok: true, stores: await searchStores(zip.trim()) };
  } catch (e) {
    return fail(e);
  }
}

export async function chooseStore(locationId: string, name: string) {
  const { supabase, userId } = await session();
  if (!userId) return;
  await supabase.from("kroger_accounts").upsert(
    { user_id: userId, location_id: locationId, location_name: name.slice(0, 120), updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  );
  revalidatePath("/groceries/kroger");
}

export async function changeStore() {
  const { supabase, userId } = await session();
  if (!userId) return;
  await supabase.from("kroger_accounts").update({ location_id: null, location_name: null }).eq("user_id", userId);
  revalidatePath("/groceries/kroger");
}

export async function disconnectKroger() {
  const { supabase, userId } = await session();
  if (!userId) return;
  await supabase.from("kroger_accounts").delete().eq("user_id", userId);
  revalidatePath("/groceries/kroger");
}

export async function searchKroger(term: string): Promise<{ ok: true; products: KrogerProduct[] } | Fail> {
  const { supabase } = await session();
  const account = await getKrogerAccount(supabase);
  if (!account?.location_id) return { ok: false, error: "Pick a store first." };
  try {
    return { ok: true, products: await searchProducts(term, account.location_id, 8) };
  } catch (e) {
    return fail(e);
  }
}

/** Remember the household's pick for this grocery item, so it's preselected next time. */
export async function rememberProduct(itemKey: string, p: KrogerProduct) {
  const { supabase, userId } = await session();
  if (!userId) return;
  await supabase.from("kroger_product_choices").upsert(
    {
      item_key: itemKey,
      upc: p.upc,
      description: p.description,
      brand: p.brand,
      size: p.size,
      image_url: p.imageUrl,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "household_id,item_key" },
  );
}

export async function sendToKroger(
  items: CartItem[],
  modality: "PICKUP" | "DELIVERY",
): Promise<{ ok: true; count: number } | Fail> {
  const clean = items
    .filter((i) => /^\d{6,14}$/.test(i.upc))
    .map((i) => ({ upc: i.upc, quantity: Math.min(99, Math.max(1, Math.round(i.quantity))) }));
  if (!clean.length) return { ok: false, error: "Nothing selected to add." };
  const { supabase } = await session();
  const account = await getKrogerAccount(supabase);
  if (!account) return { ok: false, error: "Connect your Kroger account first.", reconnect: true };
  try {
    const token = await userToken(supabase, account);
    if (!token) return { ok: false, error: "Your Kroger sign-in expired. Connect again.", reconnect: true };
    await addToCart(token, clean, modality);
    return { ok: true, count: clean.length };
  } catch (e) {
    return fail(e);
  }
}
