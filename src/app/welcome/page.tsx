import type { Metadata } from "next";
import Link from "next/link";
import Illustration from "@/components/Illustration";
import Wordmark, { SiteUrl } from "@/components/Wordmark";

export const metadata: Metadata = {
  title: "Get Groceries Get Cooking: plan meals, recipes and groceries",
  description:
    "Save recipes, plan the week, and turn it into a smart grocery list. On your own or with your household.",
};

const FEATURES = [
  {
    art: "empty-recipes" as const,
    title: "Your recipes, in one place",
    text: "Save family favorites, or paste a link from almost any recipe site and the photo, ingredients and steps come along.",
  },
  {
    art: "empty-plan" as const,
    title: "Plan the week in a minute",
    text: "Drop recipes onto days, or let Auto-pick fill your week with variety. Send meals to Google Calendar.",
  },
  {
    art: "empty-groceries" as const,
    title: "A grocery list that builds itself",
    text: "Add a week's ingredients with one tap. Items sort by store section, with quick-add for staples, search, swipe to delete, and a reminder of when you last bought something.",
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
        <Wordmark size="lg" />
        <Illustration name="pantry-shelf" className="w-full max-w-md" />
        <h1 className="text-4xl font-bold leading-tight">
          Plan meals.<br />Shop smarter.<br />Waste less.
        </h1>
        <p className="max-w-md text-slate">
          Your recipes, your weekly menu and your grocery list, all in one place. Use it on your own, or share it with your household.
        </p>
        <div className="flex w-full max-w-xs flex-col gap-2">
          <Link href="/login" className="btn !py-3 text-lg">Get started</Link>
          <Link href="/login" className="btn-ghost !py-3">I already have an account</Link>
        </div>
        <p className="text-sm text-slate">Invite-only for now. Ask for an invitation to get access.</p>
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

      <footer className="flex flex-col items-center gap-3 pb-6 text-center">
        <p className="text-lg font-semibold font-display">Ready to plan this week?</p>
        <Link href="/login" className="btn w-full max-w-xs !py-3 text-lg">Get started</Link>
      </footer>
    </main>
  );
}
