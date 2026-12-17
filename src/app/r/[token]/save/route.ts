import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PENDING_SHARE_COOKIE, isShareToken } from "@/lib/share";

/** Saves a shared recipe into the signed-in person's household and opens it. */
export async function GET(req: NextRequest, { params }: RouteContext<"/r/[token]/save">) {
  const { token } = await params;
  if (!isShareToken(token)) return NextResponse.redirect(new URL("/", req.url));

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return NextResponse.redirect(new URL(`/r/${token}`, req.url));

  const { data, error } = await supabase.rpc("save_shared_recipe", { share_token: token });
  if (error) {
    if (/no household/i.test(error.message)) {
      // Set up a household first; setup sends them back here afterwards.
      const res = NextResponse.redirect(new URL("/setup", req.url));
      res.cookies.set(PENDING_SHARE_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 86_400 });
      return res;
    }
    // Free plan with no room left: back to the recipe, with a note about the limit.
    if (/recipe_limit/.test(error.message)) return NextResponse.redirect(new URL(`/r/${token}?full=1`, req.url));
    return NextResponse.redirect(new URL(`/r/${token}`, req.url));
  }

  const { id, copied } = data as { id: string; copied: boolean };
  const res = NextResponse.redirect(new URL(`/recipes/${id}${copied ? "?saved=1" : ""}`, req.url));
  res.cookies.delete(PENDING_SHARE_COOKIE);
  return res;
}
