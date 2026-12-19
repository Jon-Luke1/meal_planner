import type { Metadata } from "next";
import { requireHousehold } from "@/lib/household";
import Wordmark from "@/components/Wordmark";
import { ALEXA, isAmazonRedirect } from "@/lib/voice-auth";
import { allowAlexa, denyAlexa } from "./actions";

export const metadata: Metadata = { title: "Link Alexa", robots: { index: false, follow: false } };

/**
 * The "Allow" screen Alexa opens during account linking (signed-out visitors are sent to sign in
 * first and come back here). Only Amazon's own return addresses are accepted.
 */
export default async function AlexaLinkPage({ searchParams }: PageProps<"/alexa/link">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const clientId = one(sp.client_id), redirectUri = one(sp.redirect_uri), state = one(sp.state);
  const valid = !!ALEXA.clientId() && clientId === ALEXA.clientId() && one(sp.response_type) === "code" && isAmazonRedirect(redirectUri);
  const { household } = await requireHousehold();

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-5 p-6 text-center">
      <div className="flex justify-center"><Wordmark /></div>
      {valid ? (
        <>
          <h1 className="text-2xl font-bold">Link Alexa?</h1>
          <p className="text-slate">
            Alexa will be able to add items to <strong className="text-ink">{household.name}</strong>’s grocery list and
            read it back to you. You can unlink it any time from Home → Account.
          </p>
          <p className="rounded-xl bg-sand p-3 text-sm">Try: “Alexa, ask Get Groceries to add milk and eggs.”</p>
          <form className="flex flex-col gap-2">
            <input type="hidden" name="client_id" value={clientId} />
            <input type="hidden" name="redirect_uri" value={redirectUri} />
            <input type="hidden" name="state" value={state} />
            <button className="btn !py-3 text-lg" formAction={allowAlexa}>Allow</button>
            <button className="btn-ghost" formAction={denyAlexa}>Cancel</button>
          </form>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold">This link didn’t come from Alexa</h1>
          <p className="text-slate">Start linking from the Get Groceries skill in the Alexa app.</p>
        </>
      )}
    </main>
  );
}
