/**
 * "Share with a friend": a link to the app tagged with the household's share code, so a friend who
 * signs up from it is credited (both households get more free recipe spots) and shows up as
 * "friend" in the source report.
 */
export const shareAppUrl = (origin: string, code: string | null | undefined) =>
  `${origin}/?utm_source=friend&utm_medium=share${code ? `&ref=${encodeURIComponent(code)}` : ""}`;

export const SHARE_APP_TEXT =
  "I’ve been using Get Groceries Get Cooking to plan meals and make our grocery list. It’s free:";

/**
 * Opens the share sheet (or copies the link). Returns a message to show, or null when shared or
 * cancelled. `onShared` runs once the link has gone out.
 */
export async function shareLink(
  { title, text, url }: { title: string; text: string; url: string },
  onShared?: () => void,
): Promise<string | null> {
  try {
    if (navigator.share) {
      await navigator.share({ title, text, url });
      onShared?.();
      return null;
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return null; // closed the share sheet
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    onShared?.();
    return "Link copied. Paste it into a message.";
  } catch {
    return url;
  }
}
