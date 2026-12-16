"use client";

import { useActionState } from "react";
import { createHousehold, joinHousehold } from "./actions";
import Illustration from "@/components/Illustration";

/** Start or join a household. `inviteCode` is filled in when they signed up from an invite link. */
export default function SetupForms({ inviteCode, giftCode = null }: { inviteCode: string | null; giftCode?: string | null }) {
  const [createMsg, createAction, creating] = useActionState(createHousehold, null);
  const [joinMsg, joinAction, joining] = useActionState(joinHousehold, null);

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 p-6">
      <Illustration name="pantry-shelf" className="w-full" />
      <h1 className="text-2xl font-bold">Set up your household</h1>
      <form action={createAction} className="card flex flex-col gap-3">
        <h2 className="font-semibold">Start a new household</h2>
        {giftCode && <input type="hidden" name="gift" value={giftCode} />}
        <p className="text-sm text-slate">Do this first. Anyone you cook with can join later with your invite code.</p>
        <input className="input" name="name" placeholder="Household name (e.g. Our kitchen)" />
        <button className="btn" disabled={creating}>Create</button>
        {createMsg && <p className="text-sm text-danger">{createMsg}</p>}
      </form>
      <form action={joinAction} className="card flex flex-col gap-3">
        <h2 className="font-semibold">Join an existing household</h2>
        <input className="input" name="code" placeholder="Invite code" required defaultValue={inviteCode ?? ""} />
        <button className="btn-ghost" disabled={joining}>Join</button>
        {joinMsg && <p className="text-sm text-danger">{joinMsg}</p>}
      </form>
    </main>
  );
}
