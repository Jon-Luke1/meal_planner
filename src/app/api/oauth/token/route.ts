import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ALEXA, hashSecret, isAlexaClient, newSecret } from "@/lib/voice-auth";

const json = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });

/**
 * OAuth token endpoint for Alexa account linking: swaps the one-time code from the Allow screen for
 * tokens, and renews access tokens with the refresh token. Only hashes are stored.
 */
export async function POST(req: NextRequest) {
  const form = new URLSearchParams(await req.text());
  if (!isAlexaClient(req.headers.get("authorization"), form)) return json({ error: "invalid_client" }, 401);
  const db = createAdminClient();
  const expires = () => new Date(Date.now() + ALEXA.accessSeconds * 1000).toISOString();

  if (form.get("grant_type") === "authorization_code") {
    const code = form.get("code") ?? "";
    const { data: row } = await db.from("oauth_codes").select("*").eq("code_hash", hashSecret(code)).maybeSingle();
    // One use only, whatever happens next.
    if (row) await db.from("oauth_codes").delete().eq("code_hash", row.code_hash);
    const redirectUri = form.get("redirect_uri");
    if (!row || new Date(row.expires_at) < new Date() || (redirectUri && redirectUri !== row.redirect_uri)) {
      return json({ error: "invalid_grant" }, 400);
    }
    const access = newSecret(), refresh = newSecret();
    const { error } = await db.from("voice_links").insert({
      user_id: row.user_id, client: "alexa", access_hash: hashSecret(access), refresh_hash: hashSecret(refresh), access_expires_at: expires(),
    });
    if (error) return json({ error: "server_error" }, 500);
    return json({ access_token: access, token_type: "bearer", expires_in: ALEXA.accessSeconds, refresh_token: refresh });
  }

  if (form.get("grant_type") === "refresh_token") {
    const refresh = form.get("refresh_token") ?? "";
    const { data: link } = await db.from("voice_links").select("id").eq("refresh_hash", hashSecret(refresh)).maybeSingle();
    if (!link) return json({ error: "invalid_grant" }, 400);
    // The refresh token stays the same, so a retried request can't lock Alexa out.
    const access = newSecret();
    await db.from("voice_links").update({ access_hash: hashSecret(access), access_expires_at: expires() }).eq("id", link.id);
    return json({ access_token: access, token_type: "bearer", expires_in: ALEXA.accessSeconds, refresh_token: refresh });
  }

  return json({ error: "unsupported_grant_type" }, 400);
}
