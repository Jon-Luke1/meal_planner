import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import Illustration from "@/components/Illustration";
import Wordmark, { SiteUrl } from "@/components/Wordmark";
import { isGiftCode } from "@/lib/gift";
import { createClient } from "@/lib/supabase/server";
import ApplyGift from "./ApplyGift";

// The database also returns the sender's household name; it isn't shown.
type Gift = { days: number };

const getGift = cache(async (code: string): Promise<Gift | null> => {
  if (!isGiftCode(code)) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_trial_gift", { gift_code: code });
  return (data as Gift | null) ?? null;
});

// Link previews in Messages say what the gift is.
export async function generateMetadata({ params }: PageProps<"/gift/[code]">): Promise<Metadata> {
  const gift = await getGift((await params).code);
  return gift
    ? {
        title: gift.days >= 90
          ? "A gift for you: 3 months of Unlimited · Get Groceries Get Cooking"
          : "You’re invited · Get Groceries Get Cooking",
        description: "Save recipes from anywhere, plan your week and get a grocery list that writes itself.",
      }
    : { title: "Gift link · Get Groceries Get Cooking" };
}

/** Opened from a founder's "3 months of Unlimited" link (older links were 14-day trials, now just an invite). */
export default async function GiftPage({ params }: PageProps<"/gift/[code]">) {
  const { code } = await params;
  const gift = await getGift(code);

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  let household: { name: string } | null = null;
  if (userId && gift) {
    const { data } = await supabase
      .from("household_members")
      .select("households(name)")
      .eq("user_id", userId)
      .maybeSingle();
    const h = data?.households;
    household = (Array.isArray(h) ? h[0] : h) ?? null;
  }

  let body: React.ReactNode;
  if (!gift) {
    body = (
      <>
        <h1 className="text-2xl font-bold">This gift link doesn’t work</h1>
        <p className="text-slate">It may have been used already or mistyped. The app is still free to use, no card needed.</p>
        <Link href="/" className="btn">See what it’s about</Link>
      </>
    );
  } else {
    const long = gift.days >= 90;
    body = (
      <>
        <p className="text-sm font-medium uppercase tracking-wide text-taupe">{gift.days >= 90 ? "🎁 A gift for you" : "You’re invited"}</p>
        <h1 className="text-3xl font-bold">{long ? "3 months of Unlimited" : "Try Get Groceries Get Cooking"}</h1>
        <p className="text-slate">
          Save recipes from anywhere, plan your week (even to your macros), and get a grocery list that writes itself.
          {long
            ? " It’s free to use, and this gift adds unlimited recipes for 3 months. No card needed."
            : " Free to use, no card needed."}
        </p>
        {!userId ? (
          <div className="flex flex-col gap-2">
            <Link href={`/login?gift=${code}&new=1`} className="btn !py-3 text-lg">
              {long ? "Claim my 3 months" : "Create a free account"}
            </Link>
            <Link href={`/login?gift=${code}`} className="btn-ghost">I already have an account</Link>
          </div>
        ) : !household ? (
          <Link href={`/setup?gift=${code}`} className="btn !py-3 text-lg">Set up my kitchen</Link>
        ) : long ? (
          <ApplyGift code={code} householdName={household.name} />
        ) : (
          <>
            <p className="rounded-xl bg-sand p-3 text-sm">You already have an account, so you’re all set.</p>
            <Link href="/" className="btn">Open the app</Link>
          </>
        )}
      </>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-5 p-6 text-center">
      <SiteUrl />
      <div className="flex justify-center"><Wordmark /></div>
      <Illustration name="pantry-shelf" className="w-full" />
      {body}
    </main>
  );
}
