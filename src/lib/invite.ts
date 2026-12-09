/** Remembers an invite code across sign-up and email confirmation, so /setup can fill it in. */
export const PENDING_INVITE_COOKIE = "pending_invite";

/** Household invite codes are short lower-case hex (e.g. "3f9a0c21b7"); be a little lenient. */
export const isInviteCode = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9]{4,32}$/i.test(v);
