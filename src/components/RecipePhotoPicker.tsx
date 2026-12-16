"use client";

import { useRef, useState } from "react";
import { uploadRecipePhoto } from "@/lib/recipe-photo";

/**
 * The recipe's photo on the New recipe form: shows an imported photo or lets you add your own
 * (camera or photo library), change it, or remove it. The URL goes into the form as image_url.
 */
export default function RecipePhotoPicker({
  householdId,
  value,
  onChange,
}: {
  householdId: string;
  value: string | undefined;
  onChange: (url: string | undefined) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      onChange(await uploadRecipePhoto(file, householdId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t add the photo.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Recipe photo"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      {value ? (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="h-48 w-full rounded-xl object-cover" referrerPolicy="no-referrer" />
          <input type="hidden" name="image_url" value={value} />
          <div className="absolute bottom-2 right-2 flex gap-2">
            <button type="button" className="btn !bg-surface/90 !px-3 !py-1 text-sm !text-ink shadow" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? "Uploading…" : "Change photo"}
            </button>
            <button type="button" className="btn !bg-surface/90 !px-3 !py-1 text-sm !text-danger shadow" disabled={busy} onClick={() => onChange(undefined)}>
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="flex h-32 w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line bg-surface text-slate active:bg-sand/60"
        >
          <span className="text-2xl" aria-hidden>📷</span>
          <span className="text-sm font-medium">{busy ? "Uploading…" : "Add a photo"}</span>
          <span className="text-xs">Take one or choose from your library</span>
        </button>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
