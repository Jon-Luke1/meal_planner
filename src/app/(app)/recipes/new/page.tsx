"use client";

import { useActionState } from "react";
import { createRecipe } from "../actions";

export default function NewRecipePage() {
  const [msg, action, pending] = useActionState(createRecipe, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold">New recipe</h1>
      <input className="input" name="title" placeholder="Title" required />
      <textarea className="input" name="description" placeholder="Description (optional)" rows={2} />
      <div className="grid grid-cols-3 gap-2">
        <input className="input" name="servings" type="number" min={1} placeholder="Servings" />
        <input className="input" name="prep_minutes" type="number" min={0} placeholder="Prep min" />
        <input className="input" name="cook_minutes" type="number" min={0} placeholder="Cook min" />
      </div>
      <label className="text-sm font-medium">Ingredients <span className="font-normal text-stone-500">(one per line, e.g. “2 cups flour”)</span></label>
      <textarea className="input font-mono text-sm" name="ingredients" rows={7} placeholder={"2 cups flour\n1 tsp salt\n3 eggs"} />
      <label className="text-sm font-medium">Instructions</label>
      <textarea className="input" name="instructions" rows={6} />
      <input className="input" name="tags" placeholder="Tags, comma separated (dinner, quick)" />
      <input className="input" name="source_url" type="url" placeholder="Source URL (optional)" />
      <button className="btn" disabled={pending}>Save recipe</button>
      {msg && <p className="text-sm text-red-600">{msg}</p>}
    </form>
  );
}
