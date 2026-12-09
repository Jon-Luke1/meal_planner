import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { exchangeCode, krogerRedirectUri } from "@/lib/kroger";
import { tokenColumns } from "@/lib/kroger-account";

/** Kroger sends the shopper back here after they approve access. */
export async function GET(req: NextRequest) {
  const back = (error?: string) => {
    const url = new URL("/groceries/kroger", req.url);
    if (error) url.searchParams.set("error", error);
    const res = NextResponse.redirect(url);
    res.cookies.delete({ name: "kroger_state", path: "/api/kroger" });
    return res;
  };

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state || state !== req.cookies.get("kroger_state")?.value) return back("connect");

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return NextResponse.redirect(new URL("/login", req.url));

  try {
    const tokens = await exchangeCode(code, krogerRedirectUri(req.nextUrl.origin));
    const { error } = await supabase
      .from("kroger_accounts")
      .upsert({ user_id: userId, ...tokenColumns(tokens) }, { onConflict: "user_id" });
    if (error) return back("save");
  } catch {
    return back("connect");
  }
  return back();
}
