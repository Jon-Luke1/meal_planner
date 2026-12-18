"use server";

import { after } from "next/server";
import { requireHousehold } from "@/lib/household";
import { accessFor } from "@/lib/billing";
import { sendEmail } from "@/lib/email";
import { LEGAL } from "@/lib/legal";

const KINDS = { idea: "Idea", problem: "Problem", other: "Feedback" } as const;
export type FeedbackKind = keyof typeof KINDS;

/**
 * Saves feedback from Home → Account. It's always stored (see /analytics/feedback); if email is set
 * up, it's also sent to the support inbox with Reply-To set to the sender, so a reply goes to them.
 */
export async function sendFeedback(kind: FeedbackKind, message: string): Promise<{ ok: true } | { error: string }> {
  const text = message.trim().slice(0, 4000);
  if (!text) return { error: "Write a message first." };
  const { supabase, household } = await requireHousehold();
  const { error } = await supabase.rpc("submit_feedback", { p_kind: kind, p_message: text });
  if (error) {
    return { error: /rate_limit/.test(error.message) ? "That’s a lot of messages! Try again in a little while." : "Couldn’t send that. Try again in a moment." };
  }

  const { data: claims } = await supabase.auth.getClaims();
  const email = typeof claims?.claims.email === "string" ? claims.claims.email : undefined;
  const label = KINDS[kind] ?? KINDS.other;
  // Send the email after responding, so the person isn't kept waiting on it.
  after(() =>
    sendEmail({
      to: process.env.FEEDBACK_EMAIL || LEGAL.email,
      replyTo: email,
      subject: `${label} from ${email ?? "a user"}: ${text.split("\n")[0].slice(0, 60)}`,
      text: [
        text,
        "",
        "—",
        `From: ${email ?? "unknown"}`,
        `Household: ${household.name}`,
        `Plan: ${accessFor(household).kind}`,
        "Reply to this email to answer them. All feedback: https://www.groceries.cooking/analytics/feedback",
      ].join("\n"),
    }),
  );
  return { ok: true };
}
