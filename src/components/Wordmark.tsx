/**
 * Get Groceries Get Cooking logo: a pantry-arch mark and a stacked wordmark.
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

/** A cast-iron skillet seen from above: rim, cooking surface with a soft sheen, pour spouts, handle and helper nub. */
function Skillet({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 41 41" className={className} aria-hidden="true">
      <g transform="rotate(40 15 15)">
        {/* long handle with a hanging hole */}
        <path d="M25 12.2h19.5a3 3 0 0 1 0 5.6H25z" fill="#2f3130" />
        <circle cx="43" cy="15" r="1.3" fill="#f3eee7" />
        {/* helper handle opposite */}
        <path d="M3.5 12.4h-2.2a2.6 2.6 0 0 0 0 5.2h2.2z" fill="#2f3130" />
        {/* rim (with two little pour spouts) and cooking surface */}
        <circle cx="15" cy="15" r="12.5" fill="#2f3130" />
        <path d="M15 2.3l1.6-1.6 1.2 1.9zM15 27.7l1.6 1.6 1.2-1.9z" fill="#2f3130" />
        <circle cx="15" cy="15" r="10.2" fill="#454846" />
        <path d="M8.6 9.4a8.6 8.6 0 0 1 7.6-3.1" stroke="#6f726f" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}

export const APP_NAME = "Get Groceries Get Cooking";

export const TAGLINE = "Meal planning, shopping, cooking — made simple";

/**
 * Logo lockup: the pantry-arch mark beside "Groceries[skillet]Cooking" on one line, reading like
 * the web address, with a light italic "Get" perched above and just left of each word, and the
 * tagline underneath. The address itself is shown by <SiteUrl /> at the top of public pages.
 */
export default function Wordmark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const s = {
    sm: { mark: "h-10 w-10", name: "text-lg", get: "text-[0.6rem]", sub: "text-[0.55rem]" },
    md: { mark: "h-14 w-14", name: "text-2xl", get: "text-xs", sub: "text-[0.68rem]" },
    lg: { mark: "h-14 w-14", name: "text-[1.7rem]", get: "text-sm", sub: "text-[0.8rem]" },
  }[size];
  const get = `absolute bottom-full left-[-0.35em] mb-[-0.3em] font-display font-light italic leading-none tracking-normal text-slate ${s.get}`;
  return (
    <span className="inline-flex items-center gap-3 text-ink" role="img" aria-label={`${APP_NAME}: ${TAGLINE}`}>
      <Mark className={`${s.mark} shrink-0`} />
      <span className="flex flex-col leading-[1.05]" aria-hidden="true">
        <span className={`flex items-baseline pt-[0.45em] font-display font-bold tracking-tight ${s.name}`}>
          <span className="relative">
            <span className={get}>Get</span>Groceries
          </span>
          {/* The skillet is the "." of Groceries.Cooking. */}
          <Skillet className="relative top-[0.3em] ml-[0.03em] mr-[-0.16em] inline-block h-[0.64em] w-[0.64em] shrink-0" />
          <span className="relative text-accent">
            <span className={get}>Get</span>Cooking
          </span>
        </span>
        <span className={`mt-1 font-display text-slate ${s.sub}`}>
          Meal planning, shopping, cooking&nbsp;&mdash; <em className="whitespace-nowrap font-semibold text-ink">made simple</em>
        </span>
      </span>
    </span>
  );
}

/** The web address, small and letter-spaced, for the top of the public pages. */
export function SiteUrl({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center font-sans text-[0.7rem] font-medium tracking-[0.14em] text-taupe ${className}`}>
      www.Groceries.Cooking
    </p>
  );
}
