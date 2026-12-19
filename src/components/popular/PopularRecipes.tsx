import { createClient } from "@/lib/supabase/server";
import AddPopular from "./AddPopular";

type Popular = {
  key: string;
  title: string;
  source_url: string;
  image_url: string | null;
  minutes: number;
  saves: number;
  avg_rating: number | null;
  ratings: number;
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  mine: boolean;
};

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};

/**
 * "Popular this week": website recipes other kitchens have saved, ranked by saves (this week
 * counts double) and ratings. Tapping a card opens the recipe's own page; the button copies our
 * saved version (ingredients and nutrition included) into your recipes.
 */
export default async function PopularRecipes() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("popular_recipes", { max_rows: 30 });
  const list = (data ?? []) as Popular[];

  return (
    <section className="flex flex-col gap-3" aria-labelledby="popular">
      <div>
        <h2 id="popular" className="font-display text-xl font-semibold">Popular this week</h2>
        <p className="text-sm text-slate">The recipes kitchens here are saving and rating highest. Tap one to see it on its website.</p>
      </div>
      {!list.length ? (
        <p className="card text-sm text-slate">
          As people save recipes from websites, the most popular ones will show up here.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {list.map((r) => {
            const site = host(r.source_url);
            const rating = r.avg_rating ? Number(r.avg_rating) : null;
            return (
              <div key={r.key} className="flex flex-col gap-2">
                <a
                  href={r.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative block aspect-[3/4] overflow-hidden rounded-2xl bg-sand shadow-sm"
                  aria-label={[r.title, site && `from ${site}`, r.minutes ? `${r.minutes} minutes` : "", "opens the recipe’s website"].filter(Boolean).join(", ")}
                >
                  {r.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.image_url} alt="" className="absolute inset-0 h-full w-full object-cover" referrerPolicy="no-referrer" loading="lazy" />
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center pb-16 text-5xl opacity-60" aria-hidden>🍽️</span>
                  )}
                  <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white" aria-hidden>↗</span>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-3 pb-3 pt-12 text-white" aria-hidden>
                    <div className="font-display text-base font-semibold leading-tight line-clamp-2 [text-shadow:0_1px_2px_rgb(0_0_0/0.5)]">{r.title}</div>
                    {site && <div className="mt-0.5 truncate text-[11px] text-white/85">from {site}</div>}
                    {r.minutes > 0 && <div className="mt-0.5 text-xs text-white/90">⏱ {r.minutes} min</div>}
                    {r.kcal != null && (
                      <div className="mt-0.5 text-[11px] leading-snug text-white/85">
                        {r.kcal} cal · {r.protein}g protein
                        <br />
                        {r.carbs}g carbs · {r.fat}g fat
                      </div>
                    )}
                  </div>
                </a>
                <p className="text-xs text-slate">
                  {rating ? <span className="text-[#d29b3a]">★</span> : null}
                  {rating ? ` ${rating.toFixed(1)} · ` : ""}
                  Saved by {r.saves} kitchen{r.saves === 1 ? "" : "s"}
                </p>
                <AddPopular recipeKey={r.key} title={r.title} mine={r.mine} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
