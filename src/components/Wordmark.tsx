/**
 * Groceries.Cooking logo lockup: a pantry-arch mark, "Groceries" in the display serif,
 * and "Cooking" as letter-spaced small caps with a sprouting leaf as the dot.
 * Pure SVG + CSS so it scales with the surrounding text size (set `className="text-…"`).
 */
function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="11" fill="#6a6f63" />
      <path d="M12 38V22a12 13 0 0 1 24 0v16z" fill="#e5dbd3" />
      <rect x="18.5" y="23" width="11" height="15" rx="3" fill="#ced3d4" />
      <rect x="20" y="19.5" width="8" height="4.5" rx="1.8" fill="#636562" />
      <rect x="20.5" y="29" width="7" height="6" rx="1.4" fill="#faf7f3" />
      <path d="M31 38l.6-5.5h5L37 38z" fill="#9f907f" />
      <path d="M34.1 32.5c-2.6-1-3.4-3.8-2.4-6.4 2.8.4 4.3 3.2 2.4 6.4zM34.3 32.5c2.2-.9 3.4-3 3-5.6-2.5.5-3.8 3.1-3 5.6z" fill="#95978b" />
      <rect x="9" y="37.5" width="30" height="3.5" rx="1.5" fill="#9f907f" />
    </svg>
  );
}

export default function Wordmark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const s = {
    sm: { mark: "h-8 w-8", name: "text-xl", sub: "text-[0.6rem]" },
    md: { mark: "h-11 w-11", name: "text-3xl", sub: "text-xs" },
    lg: { mark: "h-14 w-14", name: "text-4xl", sub: "text-sm" },
  }[size];
  return (
    <span className="inline-flex items-center gap-3 text-ink" role="img" aria-label="Groceries.Cooking">
      <Mark className={`${s.mark} shrink-0`} />
      <span className="flex flex-col leading-none" aria-hidden="true">
        <span className={`font-display font-bold tracking-tight ${s.name}`}>Groceries</span>
        <span className={`mt-1 flex items-center gap-1.5 font-semibold uppercase tracking-[0.32em] text-accent ${s.sub}`}>
          <svg viewBox="0 0 10 10" className="h-[1em] w-[1em]" fill="currentColor">
            <path d="M1 9C1 4 4 1 9 1c0 5-3 8-8 8z" />
          </svg>
          Cooking
        </span>
      </span>
    </span>
  );
}
