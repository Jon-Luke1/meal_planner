"use client";

import { useRef, useState } from "react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { deleteRecipe } from "@/app/(app)/recipes/actions";

/** "Delete recipe" with an are-you-sure step first. */
export default function DeleteRecipe({ recipeId, title }: { recipeId: string; title: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <form ref={form} action={deleteRecipe} onSubmit={() => setDeleting(true)}>
      <input type="hidden" name="id" value={recipeId} />
      <button type="button" className="btn-ghost text-danger" disabled={deleting} onClick={() => setAsking(true)}>
        {deleting ? "Deleting…" : "Delete recipe"}
      </button>
      <ConfirmDialog
        open={asking}
        title={`Delete “${title}”?`}
        message="It will also come off your meal plan, and any links you’ve shared to it will stop working. This can’t be undone."
        confirmLabel="Delete"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          setDeleting(true);
          form.current?.requestSubmit();
        }}
      />
    </form>
  );
}
