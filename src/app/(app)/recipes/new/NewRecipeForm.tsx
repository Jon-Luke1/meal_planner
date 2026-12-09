"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { createRecipe } from "../actions";
import { importRecipe } from "../import";
import type { ImportedRecipe } from "@/lib/recipe-import";

export default function NewRecipeForm({ initialUrl }: { initialUrl?: string }) {
  const [msg, action, pending] = useActionState(createRecipe, null);
  const [url, setUrl] = useState(initialUrl ?? "");
  const [draft, setDraft] = useState<Partial<ImportedRecipe>>({});
  const [version, setVersion] = useState(0); // remounts the form so defaults refill
  const [importMsg, setImportMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [importing, startImport] = useTransition();

  function runImport(target = url) {
    if (!target.trim()) return;
    setImportMsg(null);
    startImport(async () => {
      const res = await importRecipe(target);
      if (!res.ok) {
        setImportMsg({ text: res.error, ok: false });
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
