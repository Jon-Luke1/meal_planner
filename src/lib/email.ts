/**
 * Sends an email through Resend's API. Needs RESEND_API_KEY (and a verified sending domain in
 * Resend). Without the key it does nothing and returns false, so callers must not depend on it.
 */
export async function sendEmail(msg: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const from = process.env.EMAIL_FROM || "Get Groceries Get Cooking <feedback@groceries.cooking>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, text: msg.text, reply_to: msg.replyTo }),
    });
    if (!res.ok) console.error("Email failed", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (e) {
    console.error("Email failed", e);
    return false;
  }
}
