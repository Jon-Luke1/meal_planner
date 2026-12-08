"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RECIPE_SITES, firstUrl, recipeSearchUrl } from "@/lib/links";

/**
 * Browse recipes on their own sites (in the browser, with the author's photos, ads and credit),
 * then bring back only the ones you want by pasting the copied link.
 */
export default function FindRecipes() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [site, setSite] = useState<string | undefined>();
  const [pasteMsg, setPasteMsg] = useState<string | null>(null);

  function search(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    window.open(recipeSearchUrl(query, site), "_blank", "noopener");
  }

  async function pasteLink() {
    setPasteMsg(null);
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch {
      setPasteMsg("Couldn't read your clipboard. Paste the link into the import box instead.");
      router.push("/recipes/new");
      return;
    }
    const url = firstUrl(text);
    if (!url) {
      setPasteMsg("No link copied yet. On the recipe page, tap Share → Copy, then try again.");
      return;
    }
    router.push(`/recipes/new?url=${encodeURIComponent(url)}`);
  }

  return (
    <section className="card flex flex-col gap-3" aria-labelledby="find-recipes">
      <h2 id="find-recipes" className="font-display text-lg font-semibold">Find new recipes</h2>
      <form onSubmit={search} className="flex gap-2">
        <input
          className="input"
          type="search"
          enterKeyHint="search"
          placeholder="Chicken soup, quick pasta…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search recipes on the web"
        />
        <button className="btn" disabled={!query.trim()}>Search</button>
      </form>
      <div className="-mx-1 flex flex-wrap gap-1.5" role="group" aria-label="Search on">
        {[{ name: "Any site", domain: undefined }, ...RECIPE_SITES].map((s) => {
          const on = site === s.domain;
          return (
            <button
              key={s.name}
              type="button"
              aria-pressed={on}
              onClick={() => setSite(s.domain)}
              className={`rounded-full border px-3 py-1 text-sm ${on ? "border-accent bg-accent text-surface" : "border-line bg-surface text-slate"}`}
            >
              {s.name}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <p className="text-sm text-slate">
          Found one you like? Tap <strong>Share → Copy</strong> on the recipe page, then come back here.
        </p>
        <button type="button" className="btn-ghost" onClick={pasteLink}>📋 Import copied link</button>
        {pasteMsg && <p className="text-sm text-danger" role="status">{pasteMsg}</p>}
      </div>
    </section>
  );
}
