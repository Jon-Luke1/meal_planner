import type { SupabaseClient } from "@supabase/supabase-js";
import { addLinesForHousehold } from "@/lib/grocery-add";
import { hashSecret } from "@/lib/voice-auth";

/* What Alexa sends and expects back (only the parts we use). */
export type AlexaRequest = {
  version: string;
  session?: { new?: boolean; user?: { accessToken?: string } };
  context?: { System?: { application?: { applicationId?: string }; user?: { accessToken?: string } } };
  request: {
    type: string;
    timestamp?: string;
    intent?: { name: string; slots?: Record<string, { value?: string }> };
  };
};

type Reply = {
  version: "1.0";
  response: {
    outputSpeech: { type: "PlainText"; text: string };
    reprompt?: { outputSpeech: { type: "PlainText"; text: string } };
    card?: { type: "LinkAccount" } | { type: "Simple"; title: string; content: string };
    shouldEndSession: boolean;
  };
};

const say = (text: string, end = true, extra: Partial<Reply["response"]> = {}): Reply => ({
  version: "1.0",
  response: { outputSpeech: { type: "PlainText", text }, shouldEndSession: end, ...extra },
});
const ask = (text: string, reprompt = "What should I add?") =>
  say(text, false, { reprompt: { outputSpeech: { type: "PlainText", text: reprompt } } });

/** "milk, eggs and two pounds of chicken" → ["milk", "eggs", "two pounds of chicken"] */
export function splitItems(spoken: string): string[] {
  return spoken
    .toLowerCase()
    .replace(/\b(to|on|onto) (my|the|our) (grocery |shopping )?list\b/g, "")
    // "one and a half pounds" must not split at "and": "1 1/2 pounds"
    .replace(/\b(\d+|one|two|three|four|five|six) and a half\b/g, (_, n) => `${NUMBERS[n] ?? n} 1/2`)
    .replace(/\bhalf an? /g, "1/2 ")
    .split(/,|\band\b|\bplus\b|\balso\b|\bthen\b/)
    .map((s) => s.replace(/^\s*(some|a few|an?|the)\s+/, "").trim())
    .filter(Boolean)
    .slice(0, 12);
}

/** Spoken numbers Alexa often transcribes as words, so "two pounds of chicken" parses like "2 pounds chicken". */
const NUMBERS: Record<string, string> = {
  one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  eleven: "11", twelve: "12", dozen: "12", half: "1/2", "a half": "1/2", "a dozen": "12",
};
/** Spoken units the list parser knows by their short names ("two pounds of chicken" → "2 lb chicken"). */
const UNIT_WORDS: [RegExp, string][] = [
  [/\bpounds?\b/, "lb"], [/\bounces?\b/, "oz"],
];
export const toLine = (item: string) => {
  let line = item
    .replace(/^(a dozen|a half|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|half)\b/, (w) => NUMBERS[w] ?? w)
    .replace(/^(a|an)\s+(?=(pounds?|ounces?|gallons?|quarts?|liters?|cups?|cans?|bags?|boxes?|bottles?|jars?|packs?|loaf|bunch|head)\b)/, "1 ")
    .replace(/\b(pounds?|lbs?|ounces?|oz|cups?|cans?|bags?|boxes?|bottles?|jars?|packs?|packages?|gallons?|quarts?|liters?|loaves?|loaf|bunch(es)?|heads?) of\b/, "$1");
  for (const [re, short] of UNIT_WORDS) line = line.replace(re, short);
  return line;
};

export function listPhrase(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export const needsLinking = () =>
  say("To use Get Groceries, link your account: open the Alexa app, find the Get Groceries skill, and tap Link Account.", true, {
    card: { type: "LinkAccount" },
  });

/** The signed-in person and household behind an Alexa access token, or null. */
export async function accountFor(db: SupabaseClient, token: string | undefined) {
  if (!token) return null;
  const { data: link } = await db
    .from("voice_links")
    .select("id, user_id, access_expires_at")
    .eq("access_hash", hashSecret(token))
    .maybeSingle();
  if (!link || new Date(link.access_expires_at) < new Date()) return null;
  const { data: member } = await db.from("household_members").select("household_id").eq("user_id", link.user_id).maybeSingle();
  await db.from("voice_links").update({ last_used_at: new Date().toISOString() }).eq("id", link.id);
  return { userId: link.user_id as string, householdId: (member?.household_id as string | undefined) ?? null };
}

/** Answers one Alexa request (already verified as coming from Amazon). */
export async function handleAlexa(db: SupabaseClient, body: AlexaRequest): Promise<Reply> {
  const { type, intent } = body.request;
  if (type === "SessionEndedRequest") return say("", true);
  const name = intent?.name ?? "";
  if (["AMAZON.StopIntent", "AMAZON.CancelIntent", "AMAZON.NoIntent", "AMAZON.NavigateHomeIntent"].includes(name)) {
    return say("Okay. Happy cooking!");
  }
  if (name === "AMAZON.HelpIntent") {
    return ask("You can say things like: add milk and eggs, or, what's on my list. What should I add?");
  }

  const token = body.context?.System?.user?.accessToken ?? body.session?.user?.accessToken;
  const account = await accountFor(db, token);
  if (!account) return needsLinking();
  if (!account.householdId) return say("Open the Get Groceries app once to set up your kitchen, then try again.");

  if (type === "LaunchRequest" || name === "AMAZON.YesIntent") return ask("What should I add to your grocery list?");

  if (name === "AddItemsIntent") {
    const spoken = intent?.slots?.items?.value ?? "";
    const items = splitItems(spoken);
    if (!items.length) return ask("Sorry, I didn't catch that. What should I add?");
    const added = await addLinesForHousehold(db, account.householdId, items.map(toLine));
    if (!added.length) return ask("Sorry, I didn't catch that. What should I add?");
    const text = `Added ${listPhrase(added)}.`;
    // A one-shot ("ask Get Groceries to add milk") ends; inside a conversation, offer to add more.
    return body.session?.new === false ? ask(`${text} Anything else?`, "Anything else to add?") : say(text);
  }

  if (name === "ReadListIntent") {
    const { data } = await db
      .from("grocery_items")
      .select("name")
      .eq("household_id", account.householdId)
      .eq("checked", false)
      .order("created_at");
    const names = [...new Set((data ?? []).map((r) => r.name as string))];
    if (!names.length) return say("Your grocery list is empty.");
    const first = names.slice(0, 10);
    const more = names.length - first.length;
    return say(`You have ${names.length} item${names.length === 1 ? "" : "s"}: ${listPhrase(first)}${more ? `, and ${more} more` : ""}.`);
  }

  return ask("I can add things to your grocery list. Try saying: add milk and eggs.");
}
