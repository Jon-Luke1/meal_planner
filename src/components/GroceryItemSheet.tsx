"use client";

import { useEffect, useRef, useState } from "react";
import type { Line } from "@/lib/grocery-lines";

/** Small window for one grocery line: which recipes it's for, and a note to add or change. */
export default function GroceryItemSheet({
  line,
  onClose,
  onSave,
  onDelete,
}: {
  line: Line | null;
  onClose: () => void;
  onSave: (line: Line, note: string) => void;
  onDelete: (line: Line) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Keep showing the last line while the dialog closes, and only reset the draft when a
  // different line opens (not when the list refreshes underneath it).
  const [shown, setShown] = useState<Line | null>(line);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const key = line?.key ?? null;
  if (key !== openKey) {
    setOpenKey(key);
    if (line) {
      setShown(line);
      setNote(line.notes.join(" · "));
    }
  }

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (line && !d.open) d.showModal();
    if (!line && d.open) d.close();
  }, [line]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(92vw,24rem)] rounded-2xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-ink/40"
    >
      {shown && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(shown, note);
          }}
        >
          <div>
            <h2 className="text-lg font-semibold">{shown.label}</h2>
            {shown.recipes.length > 0 && (
              <p className="text-sm text-slate">For {shown.recipes.join(", ")}</p>
            )}
          </div>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Note
            <textarea
              className="input min-h-20 font-normal"
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. low-sodium, the big bag, ask at the deli"
              rows={3}
            />
          </label>
          <div className="flex items-center justify-between gap-2">
            <button type="button" className="text-sm text-danger" onClick={() => onDelete(shown)}>
              Remove from list
            </button>
            <div className="flex gap-2">
              <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
              <button className="btn">Save</button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
}
