// Dates are handled as plain YYYY-MM-DD strings (UTC math) to avoid timezone drift.
export const toISO = (d: Date) => d.toISOString().slice(0, 10);
export const fromISO = (s: string) => new Date(`${s}T00:00:00Z`);

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toISO(d);
}

/** Monday of the week containing `iso`. */
export function weekStart(iso: string): string {
  const d = fromISO(iso);
  const dow = (d.getUTCDay() + 6) % 7; // Mon=0
  return addDays(iso, -dow);
}

export function todayISO(): string {
  return toISO(new Date());
}

export function dayLabel(iso: string): string {
  return fromISO(iso).toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
  });
}
