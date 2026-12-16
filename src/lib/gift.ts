/** Remembers a gift-trial code across sign-up and email confirmation, so /setup can apply it. */
export const PENDING_GIFT_COOKIE = "pending_gift";

/** Gift codes are 12 lower-case hex characters. */
export const isGiftCode = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{12}$/i.test(v);

export const giftLabel = (days: number) => (days >= 90 ? "3-month" : `${days}-day`);
