export type AutoPickInput = {
  /** Recipes that may be chosen. */
  recipeIds: string[];
  /** Days (YYYY-MM-DD) the user asked to fill. */
  days: string[];
  /** Days that already have this meal; these are left alone. */
  takenDays: Set<string>;
  /** Recipes planned around these dates; used last so the plan stays varied. */
  recentRecipeIds: Set<string>;
  rng?: () => number;
};

export type AutoPickResult = {
  picks: { date: string; recipeId: string }[];
  skippedDays: string[];
};

function shuffle<T>(items: T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Chooses one recipe per day. Unused recipes go first, recently planned ones last,
 * nothing repeats until every recipe has been used, and the same recipe is never
 * chosen on back-to-back days.
 */
export function planAutoPick({
  recipeIds,
  days,
  takenDays,
  recentRecipeIds,
  rng = Math.random,
}: AutoPickInput): AutoPickResult {
  const all = [...new Set(recipeIds)];
  const wanted = [...new Set(days)].sort();
  const skippedDays = wanted.filter((d) => takenDays.has(d));
  const open = wanted.filter((d) => !takenDays.has(d));
  if (!all.length) return { picks: [], skippedDays };

  let queue = [
    ...shuffle(all.filter((id) => !recentRecipeIds.has(id)), rng),
    ...shuffle(all.filter((id) => recentRecipeIds.has(id)), rng),
  ];
  const picks: AutoPickResult["picks"] = [];
  for (const date of open) {
    if (!queue.length) {
      queue = shuffle(all, rng);
      const last = picks[picks.length - 1]?.recipeId;
      if (queue.length > 1 && queue[0] === last) [queue[0], queue[1]] = [queue[1], queue[0]];
    }
    picks.push({ date, recipeId: queue.shift() as string });
  }
  return { picks, skippedDays };
}
