"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { createRecipe } from "../actions";
import { importRecipe } from "../import";
import type { ImportedRecipe } from "@/lib/recipe-import";
import { parsePastedRecipe } from "@/lib/recipe-paste";

export default function NewRecipeForm({ initialUrl }: { initialUrl?: string }) {
  const [msg, action, pending] = useActionState(createRecipe, null);
  const [url, setUrl] = useState(initialUrl ?? "");
  const [draft, setDraft] = useState<Partial<ImportedRecipe>>({});
  const [version, setVersion] = useState(0); // remounts the form so defaults refill
  const [importMsg, setImportMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [importing, startImport] = useTransition();
  // "Paste the recipe": for sites that don't let the importer read them.
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState("");
  const [pasteMsg, setPasteMsg] = useState<string | null>(null);

  function applyPasted() {
    const r = parsePastedRecipe(pasted);
    if (!r || (!r.ingredients && !r.instructions)) {
      setPasteMsg("Couldn’t find an “Ingredients” heading. Copy the whole recipe card, from the title to the last step, and try again.");
      return;
    }
    setDraft((d) => ({
      ...d,
      title: r.title || d.title,
      ingredients: r.ingredients,
      instructions: r.instructions,
      servings: r.servings ?? d.servings ?? null,
      prep_minutes: r.prep_minutes ?? d.prep_minutes ?? null,
      cook_minutes: r.cook_minutes ?? d.cook_minutes ?? null,
      source_url: d.source_url || url.trim(),
    }));
    setVersion((v) => v + 1);
    setPasteMsg(null);
    setPasteOpen(false);
    setPasted("");
    setImportMsg({ text: "Filled in from your paste. Check the details below, then save.", ok: true });
  }

  function runImport(target = url) {
    if (!target.trim()) return;
    setImportMsg(null);
    startImport(async () => {
      const res = await importRecipe(target);
      if (!res.ok) {
        setImportMsg({ text: res.error, ok: false });
        if (res.paste) {
          setPasteOpen(true);
          setDraft((d) => ({ ...d, source_url: target.trim() }));
          setVersion((v) => v + 1);
        }
        return;
      }
      setDraft(res.recipe);
      setVersion((v) => v + 1);
      setImportMsg({ text: "Imported. Review the details below, then save.", ok: true });
    });
  }

  // Arrived with a link (pasted from the clipboard or shared from another app): import it right away.
  const autoImported = useRef(false);
  useEffect(() => {
    if (initialUrl && !autoImported.current) {
      autoImported.current = true;
      runImport(initialUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrl]);

  return (
    <div className="flex flex-col gap-3">
      <Link href="/recipes" className="inline-flex w-fit items-center gap-1 text-sm text-accent">
        <span aria-hidden>←</span> All recipes
      </Link>
      <h1 className="text-2xl font-bold">New recipe</h1>

      <div className="card flex flex-col gap-2">
        <label className="text-sm font-medium">Import from a link</label>
        <div className="flex gap-2">
          <input
            className="input"
            type="url"
            inputMode="url"
            placeholder="https://…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button type="button" className="btn" onClick={() => runImport()} disabled={importing || !url.trim()}>
            {importing ? "Importing…" : "Import"}
          </button>
        </div>
        {importMsg && (
          <p className={`text-sm ${importMsg.ok ? "text-accent" : "text-danger"}`}>{importMsg.text}</p>
        )}
        {pasteOpen ? (
          <div className="flex flex-col gap-2 border-t border-line pt-3">
            <label htmlFor="paste" className="text-sm font-medium">Paste the recipe</label>
            <p className="text-sm text-slate">
              On the recipe page, press and hold on the recipe’s title, drag to select down to the last step, and tap{" "}
              <strong>Copy</strong>. Then paste it here.
            </p>
            <textarea
              id="paste"
              className="input text-sm"
              rows={6}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder={"Chocolate Chip Cookies\nIngredients\n1 cup butter\n…\nInstructions\n1. Preheat the oven…"}
            />
            {pasteMsg && <p className="text-sm text-danger">{pasteMsg}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setPasteOpen(false)}>Cancel</button>
              <button type="button" className="btn" disabled={!pasted.trim()} onClick={applyPasted}>Fill in recipe</button>
            </div>
          </div>
        ) : (
          <button type="button" className="self-start text-sm text-accent underline" onClick={() => setPasteOpen(true)}>
            Or paste the recipe text
          </button>
        )}
      </div>

      <form key={version} action={action} className="flex flex-col gap-3">
        {draft.image_url && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={draft.image_url} alt="" className="h-48 w-full rounded-xl object-cover" referrerPolicy="no-referrer" />
            <input type="hidden" name="image_url" value={draft.image_url} />
          </>
        )}
        <input className="input" name="title" placeholder="Title" required defaultValue={draft.title} />
        <textarea className="input" name="description" placeholder="Description (optional)" rows={2} defaultValue={draft.description} />
        <div className="grid grid-cols-3 gap-2">
          <input className="input" name="servings" type="number" min={1} placeholder="Servings" defaultValue={draft.servings ?? ""} />
          <input className="input" name="prep_minutes" type="number" min={0} placeholder="Prep min" defaultValue={draft.prep_minutes ?? ""} />
          <input className="input" name="cook_minutes" type="number" min={0} placeholder="Cook min" defaultValue={draft.cook_minutes ?? ""} />
        </div>
        <label className="text-sm font-medium">Ingredients <span className="font-normal text-slate">(one per line, e.g. “2 cups flour”)</span></label>
        <textarea className="input font-mono text-sm" name="ingredients" rows={8} placeholder={"2 cups flour\n1 tsp salt\n3 eggs"} defaultValue={draft.ingredients} />
        <label className="text-sm font-medium">Instructions</label>
        <textarea className="input" name="instructions" rows={8} defaultValue={draft.instructions} />
        <input className="input" name="tags" placeholder="Tags, comma separated (dinner, quick)" defaultValue={draft.tags} />
        <input className="input" name="source_url" type="url" placeholder="Source URL (optional)" defaultValue={draft.source_url} />
        <button className="btn" disabled={pending}>{pending ? "Saving and adding nutrition…" : "Save recipe"}</button>
        {msg && <p className="text-sm text-danger">{msg}</p>}
      </form>
    </div>
  );
}
