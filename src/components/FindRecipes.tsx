"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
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

  const pasteBox = useRef<HTMLInputElement>(null);

  function openImporter(url: string) {
    router.push(`/recipes/new?url=${encodeURIComponent(url)}`);
  }

  /**
   * iPhone's Share → Copy puts the page on the clipboard as a URL, not plain text, so
   * readText() comes back empty. Ask for every type that might hold the link first.
   */
  async function readClipboardUrl(): Promise<string | null> {
    if (navigator.clipboard?.read) {
      try {
        for (const item of await navigator.clipboard.read()) {
          for (const type of ["text/uri-list", "text/plain", "text/html"]) {
            if (!item.types.includes(type)) continue;
            const url = firstUrl(await (await item.getType(type)).text());
            if (url) return url;
          }
        }
      } catch {
        /* fall through to readText */
      }
    }
    try {
      return firstUrl(await navigator.clipboard.readText());
    } catch {
      return null;
    }
  }

  async function pasteLink() {
    setPasteMsg(null);
    const url = await readClipboardUrl();
    if (url) return openImporter(url);
    setPasteMsg(
      "Couldn't read the link automatically. Tap the box below and choose Paste.",
    );
    pasteBox.current?.focus();
  }

  function onPasteText(text: string) {
    const url = firstUrl(text);
    if (url) openImporter(url);
  }

  return (
    <section
      className="card flex flex-col gap-3"
      aria-labelledby="find-recipes"
    >
      <h2 id="find-recipes" className="font-display text-lg font-semibold">
        Find new recipes
      </h2>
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
        <button className="btn" disabled={!query.trim()}>
          Search
        </button>
      </form>
      <div
        className="-mx-1 flex flex-wrap gap-1.5"
        role="group"
        aria-label="Search on"
      >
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
          Found one you like? Tap <strong>Share → Copy</strong> on the recipe
          page, then <strong>Done</strong> to come back here.
        </p>
        <button type="button" className="btn-ghost" onClick={pasteLink}>
          📋 Import copied link
        </button>
        {pasteMsg && (
          <p className="text-sm text-danger" role="status">
            {pasteMsg}
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onPasteText(pasteBox.current?.value ?? "");
          }}
        >
          <input
            ref={pasteBox}
            className="input"
            type="url"
            inputMode="url"
            placeholder="…or tap here and Paste the link"
            aria-label="Paste a recipe link"
            onPaste={(e) => {
              const text =
                e.clipboardData.getData("text/uri-list") ||
                e.clipboardData.getData("text");
              if (firstUrl(text)) {
                e.preventDefault();
                onPasteText(text);
              }
            }}
            enterKeyHint="go"
          />
        </form>
      </div>
    </section>
  );
}
