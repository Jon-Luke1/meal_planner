import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Landing point for links in Supabase emails (password reset, email confirmation).
// Supports both the token_hash style and the PKCE `code` style.
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const tokenHash = sp.get("token_hash");
  const type = sp.get("type") as EmailOtpType | null;
  const code = sp.get("code");

  // Only allow redirects to paths on this site.
  const rawNext = sp.get("next") ?? "/";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.includes("\\") ? rawNext : "/";

  const supabase = await createClient();
  let failed = true;
  if (tokenHash && type) {
    failed = !!(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  } else if (code) {
    failed = !!(await supabase.auth.exchangeCodeForSession(code)).error;
  }

  redirect(failed ? "/login?error=link" : next);
}
