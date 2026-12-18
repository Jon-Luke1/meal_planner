import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PENDING_SHARE_COOKIE, isShareToken } from "@/lib/share";
import { PENDING_INVITE_COOKIE, isInviteCode } from "@/lib/invite";
import { PENDING_GIFT_COOKIE, isGiftCode } from "@/lib/gift";
import { SOURCE_COOKIE, parseSource } from "@/lib/source";

/**
 * First visit after sign-up (the app sends anyone without a household here). There is no setup
 * screen: this joins the family whose invite link they signed up from, or else starts a household
 * for them ("Our kitchen", renamable under Account), then applies a gift link and records how they
 * found the app, and opens the app (or the shared recipe they came for).
 */
export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) return NextResponse.redirect(new URL("/login", req.url));

  const meta = user.user_metadata ?? {};
  const cookieInvite = req.cookies.get(PENDING_INVITE_COOKIE)?.value;
  const invite = isInviteCode(cookieInvite) ? cookieInvite : isInviteCode(meta.invite) ? meta.invite : null;
  const urlGift = req.nextUrl.searchParams.get("gift");
  const cookieGift = req.cookies.get(PENDING_GIFT_COOKIE)?.value;
  const gift = [urlGift, cookieGift, meta.gift].find(isGiftCode) ?? null;

  const { data, error } = await supabase.rpc("ensure_household", { invite });
  if (error) {
    console.error("ensure_household failed", error);
    return new NextResponse("We couldn’t set up your kitchen. Please refresh to try again.", { status: 500 });
  }
  const result = data as { id: string; created: boolean; joined: boolean };

  let giftApplied = false;
  if (result.created) {
    // A brand-new household: note where they came from (credits a friend who shared) and apply a gift.
    const source = parseSource(req.cookies.get(SOURCE_COOKIE)?.value) ?? parseSource(meta.signup_source);
    if (source) await supabase.rpc("set_signup_source", { src: source });
    if (gift) giftApplied = (await supabase.rpc("redeem_trial_gift", { gift_code: gift })).data === "applied";
  }

  const pendingShare = req.cookies.get(PENDING_SHARE_COOKIE)?.value;
  const next = isShareToken(pendingShare) ? `/r/${pendingShare}/save` : giftApplied ? "/?gift=applied" : "/";
  const res = NextResponse.redirect(new URL(next, req.url));
  for (const c of [PENDING_INVITE_COOKIE, PENDING_GIFT_COOKIE, SOURCE_COOKIE]) res.cookies.delete(c);
  return res;
}
