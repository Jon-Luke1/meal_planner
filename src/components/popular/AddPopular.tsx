"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { addPopularRecipe } from "@/app/(app)/discover/actions";

/** "Add to my recipes" under a popular recipe; once added, a link to open your copy. */
export default function AddPopular({ recipeKey, title, mine }: { recipeKey: string; title: string; mine: boolean }) {
  const [added, setAdded] = useState<string | null>(null);
  const [error, setError] = useState<{ text: string; limit?: boolean } | null>(null);
  const [pending, start] = useTransition();

  if (added) {
    return (
      <div aria-live="polite">
        <Link href={`/recipes/${added}`} className="btn-ghost w-full !py-2 text-sm">✓ Added · Open</Link>
      </div>
    );
  }
  if (mine) {
    return <p className="py-2 text-center text-sm text-slate">✓ In your recipes</p>;
  }
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        className="btn w-full !py-2 text-sm"
        disabled={pending}
        aria-label={`Add ${title} to my recipes`}
        onClick={() => {
          setError(null);
          start(async () => {
            const res = await addPopularRecipe(recipeKey);
            if ("id" in res) setAdded(res.id);
            else setError({ text: res.error, limit: res.limit });
          });
        }}
      >
        {pending ? "Adding…" : "Add to my recipes"}
      </button>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error.limit ? <>Your recipe box is full. <Link href="/billing" className="underline">Go Unlimited</Link></> : error.text}
        </p>
      )}
    </div>
  );
}
