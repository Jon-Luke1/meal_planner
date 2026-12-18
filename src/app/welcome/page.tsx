import type { Metadata } from "next";
import Link from "next/link";
import AppTour from "@/components/AppTour";
import Illustration from "@/components/Illustration";
import Wordmark, { SiteUrl } from "@/components/Wordmark";
import { FREE_RECIPE_LIMIT, PLANS, type Plan } from "@/lib/billing";
import { LegalLinks } from "@/components/LegalPage";
import DeletedNotice from "@/components/DeletedNotice";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Get Groceries Get Cooking: plan meals, recipes and groceries",
  description:
    "Save recipes from anywhere, plan your week (even to your macros), and get a grocery list that writes itself. On your own or with your household.",
};

const FEATURES = [
  {
    art: "empty-recipes" as const,
    title: "Save recipes from anywhere",
    text: "Paste a link from almost any recipe site and the photo, ingredients and steps come along, or find something new on the Discover tab. Nutrition is worked out for you.",
  },
  {
    art: "empty-plan" as const,
    title: "Plan the week in a minute",
    text: "Drop recipes onto days or let Auto-pick fill the week, even to your macro targets. Scale servings for each meal and send them to your calendar.",
  },
  {
    art: "empty-groceries" as const,
    title: "A grocery list that writes itself",
    text: "One tap adds the week’s ingredients. Duplicates are combined, items sort by aisle, and staples like salt and oil are set aside so you can check the cupboard first. Send it to your Kroger cart when you’re ready.",
  },
];

const STEPS = [
  ["Create an account", "It takes a moment, no card needed."],
  ["Set up your kitchen", "Use it on your own, or share an invite code so others see the same plan and list."],
  ["Add recipes and plan", "Your grocery list follows from the plan."],
];

export default function Welcome() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-12 px-5 py-10">
      <header className="flex flex-col items-center gap-5 text-center">
        <SiteUrl className="-mt-4" />
        <Suspense><DeletedNotice /></Suspense>
        <Wordmark size="lg" />
        <Illustration name="pantry-shelf" className="w-full max-w-md" />
        <h1 className="text-4xl font-bold leading-tight">
          Plan meals.<br />Shop smarter.<br />Waste less.
        </h1>
        <p className="max-w-md text-slate">
          Save recipes from anywhere, plan your week (even to your macros), and get a grocery list that writes itself.
          Use it on your own, or share it with your household.
        </p>
        <div className="flex w-full max-w-xs flex-col gap-2">
          <Link href="/login?new=1" className="btn !py-3 text-lg">Get started free</Link>
          <Link href="/login" className="btn-ghost !py-3">I already have an account</Link>
          <p className="text-sm text-slate">Free to use. No credit card needed.</p>
        </div>
      </header>

      <section aria-labelledby="features" className="flex flex-col gap-4">
        <h2 id="features" className="text-center text-2xl font-bold">Everything you need for the week</h2>
        {FEATURES.map((f) => (
          <article key={f.title} className="card flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
            <Illustration name={f.art} className="w-40 shrink-0" />
            <div>
              <h3 className="font-display text-lg font-semibold">{f.title}</h3>
              <p className="mt-1 text-slate">{f.text}</p>
            </div>
          </article>
        ))}
      </section>

      <section aria-labelledby="tour" className="flex flex-col gap-4">
        <div className="text-center">
          <h2 id="tour" className="text-2xl font-bold">See it in action</h2>
          <p className="mt-1 text-sm text-slate">Swipe through the app.</p>
        </div>
        <AppTour />
      </section>

      <section aria-label="More reasons to try it" className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <article className="card sm:col-span-2">
            <h3 className="font-display text-lg font-semibold">🍳 Cooking for one? It works great.</h3>
            <p className="mt-1 text-slate">Plan just the meals you need, keep staples on hand, and buy only what you&apos;ll use.</p>
          </article>
          <article className="card">
            <h3 className="font-display text-lg font-semibold">🏠 Share if you like</h3>
            <p className="mt-1 text-slate">Invite the people you cook for and everyone sees the same recipes, plan and list, always up to date.</p>
          </article>
          <article className="card">
            <h3 className="font-display text-lg font-semibold">🔗 Send a recipe to a friend</h3>
            <p className="mt-1 text-slate">Share any recipe as a link. They can save it to their own kitchen with one tap.</p>
          </article>
          <article className="card">
            <h3 className="font-display text-lg font-semibold">🥗 Eating to a goal?</h3>
            <p className="mt-1 text-slate">See macros on every recipe card, and let Auto-pick choose meals that fit your protein, carb and fat split.</p>
          </article>
          <article className="card">
            <h3 className="font-display text-lg font-semibold">📱 Made for your phone</h3>
            <p className="mt-1 text-slate">Add it to your home screen and it opens like an app, ready for the store aisle.</p>
          </article>
        </div>
      </section>

      <section aria-labelledby="how" className="flex flex-col gap-4">
        <h2 id="how" className="text-center text-2xl font-bold">How it works</h2>
        <ol className="flex flex-col gap-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="card flex items-center gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-surface">{i + 1}</span>
              <span>
                <span className="block font-medium">{title}</span>
                <span className="text-sm text-slate">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="pricing" className="flex flex-col gap-4">
        <div className="text-center">
          <h2 id="pricing" className="text-2xl font-bold">Simple pricing</h2>
          <p className="mt-1 text-slate">Free to use, no card needed. One plan covers your whole household.</p>
        </div>
        <div className="card flex flex-col gap-1 text-center">
          <span className="font-display text-lg font-semibold">Free</span>
          <span className="text-3xl font-bold">$0</span>
          <span className="text-sm text-slate">
            Meal planning, grocery lists, sharing with your household, and up to {FREE_RECIPE_LIMIT} saved recipes.
          </span>
        </div>
        <div className="card flex flex-col gap-3 text-center">
          <div>
            <span className="font-display text-lg font-semibold">Unlimited</span>
            <p className="text-sm text-slate">Everything in Free, with as many recipes as you like.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(Object.keys(PLANS) as Plan[]).map((p) => {
              const info = PLANS[p];
              return (
                <div key={p} className="relative flex flex-col items-center gap-0.5 rounded-lg border border-line p-3">
                  {info.note && (
                    <span className="absolute -top-2.5 rounded-full bg-accent-deep px-2 py-0.5 text-[11px] font-semibold text-surface">
                      {info.note}
                    </span>
                  )}
                  <span className="text-sm text-slate">{info.label}</span>
                  <span className="text-2xl font-bold">
                    {info.price}<span className="text-sm font-normal text-slate">/{info.per}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        <p className="text-center text-sm text-slate">Upgrade anytime. Paid plans renew automatically until you cancel. <Link href="/terms#refunds" className="underline">Refund policy</Link></p>
      </section>

      <footer className="flex flex-col items-center gap-3 pb-6 text-center">
        <p className="text-lg font-semibold font-display">Ready to plan this week?</p>
        <Link href="/login?new=1" className="btn w-full max-w-xs !py-3 text-lg">Get started free</Link>
        <LegalLinks className="mt-6" />
      </footer>
    </main>
  );
}
