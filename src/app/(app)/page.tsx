import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { addDays, dayLabel, todayISO } from "@/lib/dates";
import { signOut } from "../login/actions";
import Wordmark from "@/components/Wordmark";
import InviteFamily from "@/components/InviteFamily";
import SwitchHousehold from "@/components/SwitchHousehold";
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

export default async function Home() {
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
  // Whether anyone else is in this household (switching away from it then deletes it).
  const { count: members } = await supabase
    .from("household_members")
    .select("user_id", { count: "exact", head: true })
    .eq("household_id", household.id);
  const access = accessFor(household);
  const plan = planText(access);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-center pt-4">
        <Wordmark />
      </div>
      <Illustration name="pantry-shelf" className="mx-auto w-full max-w-md" />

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

      <section className="card flex flex-col gap-3" aria-labelledby="household">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="household" className="font-display text-lg font-semibold">{household.name}</h2>
            <p className="text-sm text-slate">
              Invite code: <code className="font-mono">{household.invite_code}</code>
            </p>
            {plan && (
              <p className="text-sm text-slate" suppressHydrationWarning>
                {plan} · <Link href="/billing" className="text-accent underline">
                  {access.kind === "trial" || access.kind === "expired" ? "Subscribe" : "Manage"}
                </Link>
              </p>
            )}
          </div>
          <form action={signOut}>
            <button className="btn-ghost !py-1.5 text-sm">Sign out</button>
          </form>
        </div>
        <InviteFamily code={household.invite_code} householdName={household.name} />
        <SwitchHousehold currentName={household.name} alone={(members ?? 1) <= 1} />
      </section>
    </div>
  );
}
