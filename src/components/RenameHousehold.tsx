"use client";

import { useState, useTransition } from "react";
import { renameHousehold } from "@/app/(app)/home-actions";

/** The household's name, with a small Rename button that turns it into a text field. */
export default function RenameHousehold({ name }: { name: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!editing) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate font-medium">{name}</p>
        <button
          type="button"
          className="shrink-0 text-sm font-medium text-accent underline"
          onClick={() => {
            setValue(name);
            setError(null);
            setEditing(true);
          }}
        >
          Rename
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const err = await renameHousehold(value);
          if (err) setError(err);
          else setEditing(false);
        });
      }}
    >
      <label htmlFor="household-name" className="sr-only">Household name</label>
      <input
        id="household-name"
        className="input"
        value={value}
        maxLength={60}
        autoFocus
        onChange={(e) => setValue(e.target.value)}
        placeholder="e.g. The Smith kitchen"
      />
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-ghost flex-1" disabled={pending} onClick={() => setEditing(false)}>Cancel</button>
        <button className="btn flex-1" disabled={pending || !value.trim()}>{pending ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}
