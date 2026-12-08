"use client";

import { useActionState } from "react";
import { createHousehold, joinHousehold } from "./actions";

export default function SetupPage() {
  const [createMsg, createAction, creating] = useActionState(createHousehold, null);
  const [joinMsg, joinAction, joining] = useActionState(joinHousehold, null);

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 p-6">
      <h1 className="text-2xl font-bold">Set up your household</h1>
      <form action={createAction} className="card flex flex-col gap-3">
        <h2 className="font-semibold">Start a new household</h2>
        <p className="text-sm text-stone-500">Do this first. Then share the invite code with your spouse.</p>
        <input className="input" name="name" placeholder="Household name (e.g. The Lukes)" />
        <button className="btn" disabled={creating}>Create</button>
        {createMsg && <p className="text-sm text-red-600">{createMsg}</p>}
      </form>
      <form action={joinAction} className="card flex flex-col gap-3">
        <h2 className="font-semibold">Join an existing household</h2>
        <input className="input" name="code" placeholder="Invite code" required />
        <button className="btn-ghost" disabled={joining}>Join</button>
        {joinMsg && <p className="text-sm text-red-600">{joinMsg}</p>}
      </form>
    </main>
  );
}
