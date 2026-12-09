import Link from "next/link";
import AutoPick from "@/components/AutoPick";
import RecipeThumb from "@/components/RecipeThumb";
import { googleCalendarUrl } from "@/lib/calendar";
import { addDays, dayLabel, todayISO, weekStart } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { macroShares } from "@/lib/macros";
import { macroLine, perServing } from "@/lib/nutrition";
import RecipePicker, { type PickerRecipe } from "@/components/RecipePicker";
import { addWeekToGroceries } from "../groceries/actions";
import { addMeal, removeMeal, setMealServings } from "./actions";

export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const sp = await searchParams;
  const requested = typeof sp.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? sp.week : todayISO();
  const start = weekStart(requested);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  const supabase = await createClient();
  const [{ data: entries }, { data: recipes }] = await Promise.all([
    supabase
      .from("meal_plan_entries")
      .select("id, plan_date, meal, note, servings, recipes(id, title, image_url, servings)")
      .gte("plan_date", days[0])
      .lte("plan_date", days[6])
      .order("meal"),
    supabase
      .from("recipes")
      .select("id, title, tags, servings, image_url, prep_minutes, cook_minutes, recipe_ingredients(grams, kcal_100g, protein_100g, carbs_100g, fat_100g, nutrition_status)")
      .order("title"),
  ]);

  const existing: Record<string, string[]> = {};
  for (const e of entries ?? []) (existing[e.plan_date] ??= []).push(e.meal);
  const tags = [...new Set((recipes ?? []).flatMap((r) => r.tags ?? []))].sort();
  // Each recipe's calorie split, so Auto-pick can show how many match the macro targets as you drag.
  const recipeMacros = (recipes ?? []).map((r) => ({
    tags: r.tags ?? [],
    shares: macroShares(perServing(r.recipe_ingredients, r.servings)),
  }));
  // Cards for the "Pick a recipe" sheet.
  const pickerRecipes: PickerRecipe[] = (recipes ?? []).map((r) => {
    const m = perServing(r.recipe_ingredients, r.servings);
    return {
      id: r.id,
      title: r.title,
      imageUrl: r.image_url,
      minutes: (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0),
      tags: r.tags ?? [],
      macroText: m ? macroLine(m) : null,
    };
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link href={`/plan?week=${addDays(start, -7)}`} className="btn-ghost">←</Link>
        <h1 className="font-bold">Week of {dayLabel(start)}</h1>
        <Link href={`/plan?week=${addDays(start, 7)}`} className="btn-ghost">→</Link>
      </div>

      <form action={addWeekToGroceries}>
        <input type="hidden" name="start" value={days[0]} />
        <input type="hidden" name="end" value={days[6]} />
        <button className="btn w-full">Add this week’s ingredients to groceries</button>
      </form>

      <AutoPick
        key={days[0]} // reset the day selection when the week changes
        days={days.map((d) => ({ iso: d, label: dayLabel(d) }))}
        today={todayISO()}
        existing={existing}
        tags={tags}
        recipeCount={recipes?.length ?? 0}
        recipeMacros={recipeMacros}
      />

      {days.map((day) => (
        <section key={day} className="card flex flex-col gap-2">
          <h2 className="font-semibold">{dayLabel(day)}</h2>
          {entries?.filter((e) => e.plan_date === day).map((e) => {
            const recipe = Array.isArray(e.recipes) ? e.recipes[0] : e.recipes;
            const title = recipe?.title ?? e.note ?? "Meal";
            return (
              <div key={e.id} className="flex items-center gap-3">
                <RecipeThumb src={recipe?.image_url} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs capitalize text-slate">{e.meal}</div>
                  <div className="truncate font-medium">
                    {recipe ? <Link href={`/recipes/${recipe.id}`}>{recipe.title}</Link> : e.note}
                  </div>
                  {recipe && (() => {
                    const n = e.servings ?? recipe.servings;
                    return (
                      <form action={setMealServings} className="mt-0.5 flex items-center gap-1.5 text-xs text-slate">
                        <input type="hidden" name="id" value={e.id} />
                        <button name="servings" value={n - 1} disabled={n <= 1} aria-label={`Fewer servings of ${recipe.title}`}
                          className="h-6 w-6 rounded-full border border-line leading-none disabled:opacity-40">−</button>
                        <span className="tabular-nums">{n} serving{n === 1 ? "" : "s"}</span>
                        <button name="servings" value={n + 1} disabled={n >= 100} aria-label={`More servings of ${recipe.title}`}
                          className="h-6 w-6 rounded-full border border-line leading-none disabled:opacity-40">+</button>
                        {n !== recipe.servings && <span>(recipe makes {recipe.servings})</span>}
                      </form>
                    );
                  })()}
                </div>
                <a
                  href={googleCalendarUrl({ date: day, title, description: e.meal })}
                  target="_blank"
                  rel="noreferrer"
                  className="px-1 text-lg"
                  aria-label={`Add ${title} to Google Calendar`}
                  title="Add to Google Calendar"
                >
                  📅
                </a>
                <form action={removeMeal}>
                  <input type="hidden" name="id" value={e.id} />
                  <button className="px-2 text-taupe" aria-label="Remove">✕</button>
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
            <RecipePicker recipes={pickerRecipes} dayLabel={dayLabel(day)} />
          </form>
        </section>
      ))}

      <section className="card flex flex-col gap-3">
        <h2 className="font-semibold">Google Calendar</h2>
        <p className="text-sm text-slate">
          Tap 📅 next to any meal to add it as an all-day event. You pick the calendar (like “Meals”) on the event page.
        </p>
        <div className="flex flex-wrap gap-2">
          <a className="btn-ghost" href={`/plan/calendar?start=${days[0]}&end=${days[6]}`} download>
            Download this week (.ics)
          </a>
          <a className="btn-ghost" href="/plan/calendar?scope=upcoming" download>
            Download all upcoming (.ics)
          </a>
        </div>
        <details className="text-sm text-slate">
          <summary className="cursor-pointer">How to put the .ics file on your “Meals” calendar</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>On a computer, open calendar.google.com.</li>
            <li>Settings (gear) → <b>Import &amp; export</b>.</li>
            <li>Choose the downloaded file, pick your <b>Meals</b> calendar under “Add to calendar”, and import.</li>
          </ol>
          <p className="mt-2">Importing again later updates the same events instead of duplicating them.</p>
        </details>
      </section>
    </div>
  );
}
