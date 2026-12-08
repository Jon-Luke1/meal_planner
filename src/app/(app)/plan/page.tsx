import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { addDays, dayLabel, todayISO, weekStart } from "@/lib/dates";
import { addMeal, removeMeal } from "./actions";
import { addWeekToGroceries } from "../groceries/actions";

export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const sp = await searchParams;
  const requested = typeof sp.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? sp.week : todayISO();
  const start = weekStart(requested);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  const { supabase } = await requireHousehold();
  const [{ data: entries }, { data: recipes }] = await Promise.all([
    supabase
      .from("meal_plan_entries")
      .select("id, plan_date, meal, note, recipes(id, title)")
      .gte("plan_date", days[0])
      .lte("plan_date", days[6])
      .order("meal"),
    supabase.from("recipes").select("id, title").order("title"),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link href={`/plan?week=${addDays(start, -7)}`} className="btn-ghost">←</Link>
        <h1 className="font-bold">Week of {dayLabel(start)}</h1>
        <Link href={`/plan?week=${addDays(start, 7)}`} className="btn-ghost">→</Link>
      </div>

      {days.map((day) => (
        <section key={day} className="card flex flex-col gap-2">
          <h2 className="font-semibold">{dayLabel(day)}</h2>
          {entries?.filter((e) => e.plan_date === day).map((e) => {
            const recipe = Array.isArray(e.recipes) ? e.recipes[0] : e.recipes;
            return (
              <div key={e.id} className="flex items-center justify-between text-sm">
                <span>
                  <span className="text-stone-500">{e.meal}: </span>
                  {recipe ? <Link href={`/recipes/${recipe.id}`}>{recipe.title}</Link> : e.note}
                </span>
                <form action={removeMeal}>
                  <input type="hidden" name="id" value={e.id} />
                  <button className="px-2 text-stone-400" aria-label="Remove">✕</button>
                </form>
              </div>
            );
          })}
          <form action={addMeal} className="flex gap-2">
            <input type="hidden" name="plan_date" value={day} />
            <select name="meal" defaultValue="dinner" className="input w-auto">
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
              <option value="snack">Snack</option>
            </select>
            <select name="recipe_id" className="input min-w-0 flex-1" defaultValue="">
              <option value="">Pick a recipe…</option>
              {recipes?.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
            <button className="btn">Add</button>
          </form>
        </section>
      ))}

      <form action={addWeekToGroceries}>
        <input type="hidden" name="start" value={days[0]} />
        <input type="hidden" name="end" value={days[6]} />
        <button className="btn w-full">Add this week’s ingredients to groceries</button>
      </form>
    </div>
  );
}
