import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cache } from "react";
import Illustration from "@/components/Illustration";
import Wordmark, { SiteUrl } from "@/components/Wordmark";
import { isInviteCode } from "@/lib/invite";
import { createClient } from "@/lib/supabase/server";
import JoinButton from "./JoinButton";
import SwitchHousehold from "@/components/SwitchHousehold";

const householdName = cache(async (code: string): Promise<string | null> => {
  if (!isInviteCode(code)) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_household_invite", { code });
  return (data as string | null) ?? null;
});

// Link previews in Messages show who the invite is from.
export async function generateMetadata({ params }: PageProps<"/join/[code]">): Promise<Metadata> {
  const name = await householdName((await params).code);
  return name
    ? { title: `Join ${name} · Get Groceries Get Cooking`, description: "You're invited to share recipes, the weekly meal plan and the grocery list." }
    : { title: "Invite link · Get Groceries Get Cooking" };
}

/** Opened from an "Invite to family" link: join the household, signing up first if needed. */
export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  const name = await householdName(code);

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  let body: React.ReactNode;
  if (!name) {
    body = (
      <>
        <h1 className="text-2xl font-bold">This invite link doesn’t work</h1>
        <p className="text-slate">It may have been mistyped. Ask the person who invited you to send it again.</p>
        <Link href="/" className="btn-ghost">Go to the home page</Link>
      </>
    );
  } else {
    let current: { household_id: string; households: { name: string } | { name: string }[] | null } | null = null;
    if (userId) {
      const { data } = await supabase
        .from("household_members")
        .select("household_id, households(name, invite_code)")
        .eq("user_id", userId)
        .maybeSingle();
      current = data;
      const mine = Array.isArray(data?.households) ? data?.households[0] : data?.households;
      if (mine && "invite_code" in mine && mine.invite_code === code.toLowerCase()) redirect("/"); // already in it
    }
    const currentName = (Array.isArray(current?.households) ? current?.households[0] : current?.households)?.name;
    // Anyone else in their current household? If not, switching deletes it.
    let alone = true;
    if (current) {
      const { count } = await supabase
        .from("household_members")
        .select("user_id", { count: "exact", head: true })
        .eq("household_id", current.household_id);
      alone = (count ?? 1) <= 1;
    }

    body = (
      <>
        <p className="text-sm font-medium uppercase tracking-wide text-taupe">You’re invited</p>
        <h1 className="text-3xl font-bold">Join {name}</h1>
        <p className="text-slate">
          Share recipes, the weekly meal plan and the grocery list. Everything stays in sync on everyone’s phone.
        </p>
        {!userId ? (
          <div className="flex flex-col gap-2">
            <Link href={`/login?invite=${code}&new=1`} className="btn !py-3 text-lg">Create my account</Link>
            <Link href={`/login?invite=${code}`} className="btn-ghost">I already have an account</Link>
          </div>
        ) : current ? (
          <div className="flex flex-col gap-3">
            <p className="rounded-xl bg-sand p-3 text-sm">
              You’re in <strong>{currentName ?? "another household"}</strong> right now. An account can be in one household
              at a time, so joining {name} means switching.
            </p>
            <SwitchHousehold currentName={currentName ?? "your household"} alone={alone} code={code} targetName={name} />
            <Link href="/" className="text-sm text-accent">No thanks, stay where I am</Link>
          </div>
        ) : (
          <JoinButton code={code} name={name} />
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
