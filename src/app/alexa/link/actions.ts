"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ALEXA, hashSecret, isAmazonRedirect, newSecret } from "@/lib/voice-auth";

/** "Allow": make a one-time code and send the person back to the Alexa app with it. */
export async function allowAlexa(formData: FormData) {
  const clientId = String(formData.get("client_id") ?? "");
  const redirectUri = String(formData.get("redirect_uri") ?? "");
  const state = String(formData.get("state") ?? "");
  if (!ALEXA.clientId() || clientId !== ALEXA.clientId() || !isAmazonRedirect(redirectUri)) redirect("/");

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/login");

  const code = newSecret();
  const { error } = await createAdminClient()
    .from("oauth_codes")
    .insert({ code_hash: hashSecret(code), user_id: userId, client: "alexa", redirect_uri: redirectUri });
  const back = new URL(redirectUri);
  if (state) back.searchParams.set("state", state);
  if (error) back.searchParams.set("error", "server_error");
  else back.searchParams.set("code", code);
  redirect(back.toString());
}

/** "Cancel": tell Alexa the person said no. */
export async function denyAlexa(formData: FormData) {
  const redirectUri = String(formData.get("redirect_uri") ?? "");
  if (!isAmazonRedirect(redirectUri)) redirect("/");
  const back = new URL(redirectUri);
  const state = String(formData.get("state") ?? "");
  if (state) back.searchParams.set("state", state);
  back.searchParams.set("error", "access_denied");
  redirect(back.toString());
}
