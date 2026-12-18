/** Remembers an invite code across sign-up and email confirmation, so /setup can join that household. */
export const PENDING_INVITE_COOKIE = "pending_invite";

/** Household invite codes are short lower-case hex (e.g. "3f9a0c21b7"); be a little lenient. */
export const isInviteCode = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9]{4,32}$/i.test(v);

/** Accepts a bare code or a whole invite link (".../join/<code>") and returns the code. */
export function inviteCodeFrom(input: string): string | null {
  const s = input.trim();
  const code = s.match(/\/join\/([a-z0-9]+)/i)?.[1] ?? s;
  return isInviteCode(code) ? code.toLowerCase() : null;
}
