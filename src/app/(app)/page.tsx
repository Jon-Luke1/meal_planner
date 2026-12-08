import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { addDays, dayLabel, todayISO } from "@/lib/dates";
import { signOut } from "../login/actions";
import Illustration, { EmptyState } from "@/components/Illustration";

export default async function Home() {
  const { supabase, household } = await requireHousehold();
  const today = todayISO();
  const { data: entries } = await supabase
    .from("meal_plan_entries")
    .select("id, plan_date, meal, note, recipes(id, title)")
    .gte("plan_date", today)
    .lte("plan_date", addDays(today, 6))
    .order("plan_date")
    .order("meal");

  return (
    <div className="flex flex-col gap-6">
      <Illustration name="pantry-shelf" className="mx-auto w-full max-w-md" />
      <header className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">{household.name}</h1>
          <p className="text-sm text-slate">
            Invite code: <code className="font-mono">{household.invite_code}</code>
          </p>
        </div>
        <form action={signOut}>
          <button className="btn-ghost">Sign out</button>
        </form>
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Coming up this week</h2>
        {entries?.length ? (
          entries.map((e) => {
            const recipe = Array.isArray(e.recipes) ? e.recipes[0] : e.recipes;
            return (
              <div key={e.id} className="card flex justify-between">
                <span>
                  {recipe ? (
                    <Link href={`/recipes/${recipe.id}`} className="font-medium">{recipe.title}</Link>
                  ) : (
                    e.note
                  )}
                </span>
                <span className="text-sm text-slate">{dayLabel(e.plan_date)} · {e.meal}</span>
              </div>
            );
          })
        ) : (
          <EmptyState name="empty-plan">
            Nothing planned yet. <Link href="/plan" className="text-accent underline">Plan your week</Link>.
          </EmptyState>
        )}
      </section>
    </div>
  );
}
