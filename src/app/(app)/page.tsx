import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { addDays, dayLabel, todayISO } from "@/lib/dates";
import { signOut } from "../login/actions";
import Wordmark from "@/components/Wordmark";
import InviteFamily from "@/components/InviteFamily";
import SwitchHousehold from "@/components/SwitchHousehold";
import GiftTrial from "@/components/GiftTrial";
import DeleteAccount from "@/components/DeleteAccount";
import InstallPrompt from "@/components/InstallPrompt";
import Illustration, { EmptyState } from "@/components/Illustration";
import RecipeThumb from "@/components/RecipeThumb";
import { createClient } from "@/lib/supabase/server";
import { accessFor, PLANS, type Access } from "@/lib/billing";

function planText(access: Access): string | null {
  switch (access.kind) {
    case "founder": return "Founding household: free for good";
    case "legacy": return null;
    case "trial": return access.daysLeft > 1 ? `Free trial: ${access.daysLeft} days left` : "Free trial: last day";
    case "expired": return access.lapsed ? "Plan ended" : "Free trial ended";
    case "subscribed": return access.status === "past_due" ? "Payment problem: update your card"
      : access.canceling ? "Plan cancelled" : `${access.plan ? PLANS[access.plan].label : "Paid"} plan`;
  }
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const { gift } = await searchParams;
  const supabase = await createClient();
  const today = todayISO();
  // Run the week's meals and the household lookup (shared with the layout) together.
  const [{ household }, { data: entries }] = await Promise.all([requireHousehold(), supabase
    .from("meal_plan_entries")
    .select("id, plan_date, meal, note, recipes(id, title, image_url)")
    .gte("plan_date", today)
    .lte("plan_date", addDays(today, 6))
    .order("plan_date")
    .order("meal")]);
  // Whether anyone else is in this household (switching away from it, or deleting your account,
  // then deletes it), and this household's reusable 14-day gift link.
  const [{ count: members }, { data: code14 }] = await Promise.all([
    supabase
      .from("household_members")
      .select("user_id", { count: "exact", head: true })
      .eq("household_id", household.id),
    supabase.rpc("create_trial_gift", { gift_days: 14 }),
  ]);
  const alone = (members ?? 1) <= 1;
  const access = accessFor(household);
  const plan = planText(access);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-center pt-4">
        <Wordmark />
      </div>
      <Illustration name="pantry-shelf" className="mx-auto w-full max-w-md" />
      <InstallPrompt />
      {gift === "applied" && (
        <p role="status" className="card bg-sand/60 text-center font-medium">
          🎁 Gift applied: enjoy 3 months free!
        </p>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Coming up this week</h2>
        {entries?.length ? (
          entries.map((e) => {
            const recipe = Array.isArray(e.recipes) ? e.recipes[0] : e.recipes;
            return (
              <div key={e.id} className="card flex items-center gap-3 !p-3">
                <RecipeThumb src={recipe?.image_url} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">
                    {recipe ? <Link href={`/recipes/${recipe.id}`}>{recipe.title}</Link> : e.note}
                  </div>
                  <div className="text-sm capitalize text-slate">{dayLabel(e.plan_date)} · {e.meal}</div>
                </div>
              </div>
            );
          })
        ) : (
          <EmptyState name="empty-plan">
            Nothing planned yet. <Link href="/plan" className="text-accent underline">Plan your week</Link>.
          </EmptyState>
        )}
      </section>

      <section className="card flex flex-col gap-2" aria-labelledby="share-app">
        <h2 id="share-app" className="font-display text-lg font-semibold">Know someone who’d like this?</h2>
        <GiftTrial
          code14={typeof code14 === "string" ? code14 : null}
          founder={access.kind === "founder"}
          from={household.name}
        />
      </section>

      {/* Household and account details, folded away until needed. */}
      <details className="group card !p-0">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="block font-display text-lg font-semibold">Account</span>
            <span className="block truncate text-sm text-slate" suppressHydrationWarning>
              {household.name}{plan ? ` · ${plan}` : ""}
            </span>
          </span>
          <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 shrink-0 text-slate transition-transform group-open:rotate-90" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </summary>
        <div className="flex flex-col divide-y divide-line border-t border-line">
          <section className="flex flex-col gap-2 p-4" aria-labelledby="family">
            <h3 id="family" className="text-xs font-semibold uppercase tracking-wide text-slate">Family</h3>
            <p className="font-medium">{household.name}</p>
            <InviteFamily code={household.invite_code} householdName={household.name} />
            <p className="text-sm text-slate">
              Or share the invite code: <code className="font-mono text-ink">{household.invite_code}</code>
            </p>
            <SwitchHousehold currentName={household.name} alone={alone} />
          </section>
          <section className="flex flex-col gap-2 p-4" aria-labelledby="account">
            <h3 id="account" className="text-xs font-semibold uppercase tracking-wide text-slate">Account</h3>
            <p className="font-medium" suppressHydrationWarning>{plan ?? "Early access: nothing to pay"}</p>
            <Link href="/billing" className="btn-ghost w-full">
              {access.kind === "trial" || access.kind === "expired" ? "Subscribe" : "Manage plan"}
            </Link>
            <form action={signOut}>
              <button className="btn-ghost w-full">Sign out</button>
            </form>
            <DeleteAccount householdName={household.name} alone={alone} paying={access.kind === "subscribed"} />
          </section>
        </div>
      </details>
    </div>
  );
}
