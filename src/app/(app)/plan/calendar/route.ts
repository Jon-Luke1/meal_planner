import type { NextRequest } from "next/server";
import { buildIcs } from "@/lib/calendar";
import { todayISO } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// GET /plan/calendar?start=YYYY-MM-DD&end=YYYY-MM-DD   (or ?scope=upcoming)
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return new Response("Unauthorized", { status: 401 });

  const sp = request.nextUrl.searchParams;
  let query = supabase
    .from("meal_plan_entries")
    .select("id, plan_date, meal, note, recipes(title)")
    .order("plan_date")
    .limit(500);

  const start = sp.get("start");
  const end = sp.get("end");
  if (sp.get("scope") === "upcoming") {
    query = query.gte("plan_date", todayISO());
  } else if (start && end && DATE.test(start) && DATE.test(end)) {
    query = query.gte("plan_date", start).lte("plan_date", end);
  } else {
    return new Response("Bad request", { status: 400 });
  }

  const { data, error } = await query;
  if (error) return new Response("Could not load meals", { status: 500 });

  const ics = buildIcs(
    (data ?? []).map((e) => {
      const recipe = Array.isArray(e.recipes) ? e.recipes[0] : e.recipes;
      return {
        id: e.id,
        date: e.plan_date,
        title: recipe?.title ?? e.note ?? "Meal",
        description: e.meal.charAt(0).toUpperCase() + e.meal.slice(1),
      };
    }),
  );

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="meal-plan.ics"',
      "Cache-Control": "no-store",
    },
  });
}
