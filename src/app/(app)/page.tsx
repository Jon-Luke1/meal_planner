import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { addDays, dayLabel, todayISO } from "@/lib/dates";
import { signOut } from "../login/actions";
import { unlinkVoice } from "./home-actions";
import InviteFamily from "@/components/InviteFamily";
import SwitchHousehold from "@/components/SwitchHousehold";
import GiftTrial from "@/components/GiftTrial";
import RenameHousehold from "@/components/RenameHousehold";
import DeleteAccount from "@/components/DeleteAccount";
import ShareFeedback from "@/components/ShareFeedback";
import InstallPrompt from "@/components/InstallPrompt";
import Illustration, { EmptyState } from "@/components/Illustration";
import RecipeThumb from "@/components/RecipeThumb";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";
import { accessFor, formatDate, PLANS, recipeLimit, REFERRAL_BONUS, REFERRAL_MAX, type Access } from "@/lib/billing";

function planText(access: Access, limit: number): string {
  switch (access.kind) {
    case "founder": return "Founding household: free for good";
    case "gift": return `Unlimited (gift) until ${formatDate(access.endsAt)}`;
    case "free": return `Free plan: up to ${limit} recipes`;
    case "subscribed": return access.status === "past_due" ? "Payment problem: update your card"
      : access.canceling ? "Unlimited, cancelled" : `Unlimited${access.plan ? ` · ${PLANS[access.plan].label}` : ""}`;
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
  // then deletes it).
  const { count: members } = await supabase
    .from("household_members")
    .select("user_id", { count: "exact", head: true })
    .eq("household_id", household.id);
  const alone = (members ?? 1) <= 1;
  // Owner-only: a link to /analytics for the emails in ADMIN_EMAILS.
  const { data: claims } = await supabase.auth.getClaims();
  const admin = isAdminEmail(claims?.claims.email);
  // Linked voice assistants (Alexa), so they can be unlinked here. Empty until the Alexa SQL is run.
  const { data: voice } = await supabase.from("voice_links").select("id, client, created_at");
  const access = accessFor(household);
  const plan = planText(access, recipeLimit(household));
  const bonus = household.bonus_recipes ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <Illustration name="pantry-shelf" className="mx-auto w-full max-w-md" />
      <InstallPrompt />
      {gift === "applied" && (
        <p role="status" className="card bg-sand/60 text-center font-medium">
          🎁 Gift applied: enjoy 3 months of Unlimited!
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
        {access.kind === "free" && (
          <p className="-mt-1 text-sm text-slate">
            When a friend signs up from your link, you both get {REFERRAL_BONUS} more free recipes (for up to{" "}
            {REFERRAL_MAX} friends).{bonus > 0 && ` You have ${bonus} bonus recipe spots so far.`}
          </p>
        )}
        <GiftTrial founder={access.kind === "founder"} code={household.share_code} />
      </section>

      {/* Household and account details, folded away until needed. */}
      <details className="group card !p-0">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="block font-display text-lg font-semibold">Account</span>
            <span className="block truncate text-sm text-slate" suppressHydrationWarning>
              {household.name} · {plan}
            </span>
          </span>
          <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 shrink-0 text-slate transition-transform group-open:rotate-90" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </summary>
        <div className="flex flex-col divide-y divide-line border-t border-line">
          <section className="flex flex-col gap-2 p-4" aria-labelledby="family">
            <h3 id="family" className="text-xs font-semibold uppercase tracking-wide text-slate">Family</h3>
            <RenameHousehold name={household.name} />
            <InviteFamily code={household.invite_code} householdName={household.name} />
            <p className="text-sm text-slate">
              Or share the invite code: <code className="font-mono text-ink">{household.invite_code}</code>
            </p>
            <SwitchHousehold currentName={household.name} alone={alone} />
          </section>
          <section className="flex flex-col gap-2 p-4" aria-labelledby="account">
            <h3 id="account" className="text-xs font-semibold uppercase tracking-wide text-slate">Account</h3>
            <p className="font-medium" suppressHydrationWarning>{plan}</p>
            <Link href="/billing" className="btn-ghost w-full">
              {access.kind === "free" || access.kind === "gift" ? "Go Unlimited" : "Manage plan"}
            </Link>
            {(voice ?? []).map((v) => (
              <form key={v.id} action={unlinkVoice.bind(null, v.id)} className="flex items-center justify-between gap-3 text-sm">
                <span>🔊 {v.client === "alexa" ? "Alexa" : v.client} is linked</span>
                <button className="font-medium text-accent underline">Unlink</button>
              </form>
            ))}
            <ShareFeedback />
            {admin && <Link href="/analytics" className="btn-ghost w-full">Analytics</Link>}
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
