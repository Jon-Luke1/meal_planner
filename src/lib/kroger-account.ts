import type { SupabaseClient } from "@supabase/supabase-js";
import { KrogerError, refreshTokens, type Tokens } from "@/lib/kroger";

export type KrogerAccount = {
  user_id: string;
  access_token: string | null;
  refresh_token: string | null;
  expires_at: string | null;
  location_id: string | null;
  location_name: string | null;
};

/** The signed-in person's Kroger link (RLS limits this to their own row). */
export async function getKrogerAccount(supabase: SupabaseClient): Promise<KrogerAccount | null> {
  const { data } = await supabase
    .from("kroger_accounts")
    .select("user_id, access_token, refresh_token, expires_at, location_id, location_name")
    .maybeSingle();
  return data;
}

export function tokenColumns(t: Tokens) {
  return {
    access_token: t.access_token,
    ...(t.refresh_token ? { refresh_token: t.refresh_token } : {}),
    expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  };
}

/** A working Kroger access token for this person, refreshing it if needed. Null means "connect again". */
export async function userToken(supabase: SupabaseClient, account: KrogerAccount): Promise<string | null> {
  if (account.access_token && account.expires_at && new Date(account.expires_at).getTime() > Date.now() + 60_000) {
    return account.access_token;
  }
  if (!account.refresh_token) return null;
  try {
    const t = await refreshTokens(account.refresh_token);
    await supabase.from("kroger_accounts").update(tokenColumns(t)).eq("user_id", account.user_id);
    return t.access_token;
  } catch (e) {
    if (e instanceof KrogerError && (e.status === 400 || e.status === 401)) return null;
    throw e;
  }
}
