import { createClient } from "@supabase/supabase-js";


/**
 * Server-only Supabase client with the service-role key. It bypasses row-level security, so use it
 * only for writes the signed-in user can't make themselves (billing columns set by Stripe).
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
