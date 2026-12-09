"use client";

import Image from "next/image";
import { useRef, useState } from "react";

const SLIDES = [
  {
    src: "/welcome/tour/recipes.webp",
    title: "All your recipes, at a glance",
    text: "Browse by photo, search by name or ingredient, and filter for quick, high-protein or lighter meals.",
  },
  {
    src: "/welcome/tour/recipe.webp",
    title: "Nutrition, worked out for you",
    text: "Calories, protein, carbs and fat per serving, and every recipe scales up or down.",
  },
  {
    src: "/welcome/tour/discover.webp",
    title: "Discover new favorites",
    text: "Search the recipe sites you already love, then bring a recipe back with its link.",
  },
  {
    src: "/welcome/tour/plan.webp",
    title: "Your week on one screen",
    text: "Plan breakfast to dinner, set servings for each meal, and add them to your calendar.",
  },
  {
    src: "/welcome/tour/macros.webp",
    title: "Auto-pick to your macros",
    text: "Let it fill the week for you, optionally matching your protein, carb and fat targets.",
  },
  {
    src: "/welcome/tour/groceries.webp",
    title: "A list that writes itself",
    text: "One tap adds the week’s ingredients, combined and sorted by aisle, ready for the store or your Kroger cart.",
  },
];

/** Swipeable screenshots of the app with a short caption under each. */
export default function AppTour() {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const slideWidth = () => {
    const first = track.current?.children[0] as HTMLElement | undefined;
    return first ? first.offsetWidth + 16 : 1; // + gap-4
  };
  const go = (i: number) => {
    const n = Math.max(0, Math.min(SLIDES.length - 1, i));
    track.current?.scrollTo({ left: n * slideWidth(), behavior: "smooth" });
  };

  return (
    <div className="-mx-5 flex flex-col gap-4" aria-roledescription="carousel" aria-label="Tour of the app">
      <div
        ref={track}
        onScroll={(e) => setActive(Math.round(e.currentTarget.scrollLeft / slideWidth()))}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-[18%] pb-2 [scrollbar-width:none] sm:px-[30%] [&::-webkit-scrollbar]:hidden"
      >
        {SLIDES.map((s, i) => (
          <figure
            key={s.src}
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${SLIDES.length}: ${s.title}`}
            className={`flex w-full shrink-0 snap-center flex-col items-center gap-3 transition-opacity duration-300 ${i === active ? "opacity-100" : "opacity-50"}`}
          >
            <div className="w-full overflow-hidden rounded-[1.75rem] border-[5px] border-ink bg-ink shadow-xl">
              <Image
                src={s.src}
                alt={`Screenshot: ${s.title}`}
                width={780}
                height={1560}
                className="block h-auto w-full rounded-[1.4rem]"
                sizes="(min-width: 640px) 40vw, 64vw"
                priority={i === 0}
              />
            </div>
            <figcaption className="text-center">
              <span className="block font-display text-lg font-semibold">{s.title}</span>
              <span className="mt-1 block text-sm text-slate">{s.text}</span>
            </figcaption>
          </figure>
        ))}
      </div>

      <div className="flex items-center justify-center gap-3">
        <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-slate disabled:opacity-30">←</button>
        <div className="flex gap-1.5">
          {SLIDES.map((s, i) => (
            <button
              key={s.src}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show ${s.title}`}
              aria-current={i === active}
              className={`h-2 rounded-full transition-all ${i === active ? "w-6 bg-accent" : "w-2 bg-line"}`}
            />
          ))}
        </div>
        <button type="button" onClick={() => go(active + 1)} disabled={active === SLIDES.length - 1} aria-label="Next"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-slate disabled:opacity-30">→</button>
      </div>
    </div>
  );
}
