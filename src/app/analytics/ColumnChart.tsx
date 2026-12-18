"use client";

import { useState } from "react";

export type Point = { day: string; value: number };

const W = 340;
const H = 132;
const PAD = { top: 8, right: 4, bottom: 18, left: 26 };

/** A clean round top for the axis: 4, 5, 10, 20, 25, 50, 100… so the middle line is a whole number too. */
function niceMax(max: number): number {
  if (max <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 4, 5, 10]) {
    const v = m * step;
    if (v >= max && Number.isInteger(v / 2)) return v;
  }
  return 10 * step;
}

const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/**
 * One series per chart, by day: columns from a shared baseline, a hairline grid, and a readout
 * line that shows the day under your finger or pointer (the 30-day total otherwise).
 */
export default function ColumnChart({ title, unit, data }: { title: string; unit: string; data: Point[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const band = plotW / Math.max(1, data.length);
  const barW = Math.min(24, Math.max(2, band - 2));
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const total = data.reduce((s, d) => s + d.value, 0);
  const shown = hover != null ? data[hover] : null;

  const pick = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * W - PAD.left;
    const i = Math.floor(x / band);
    setHover(i >= 0 && i < data.length ? i : null);
  };

  return (
    <figure className="card flex flex-col gap-1">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">{title}</span>
        <span className="text-sm tabular-nums text-slate" aria-live="polite">
          {shown ? `${dayLabel(shown.day)}: ${shown.value.toLocaleString()} ${unit}` : `${total.toLocaleString()} in 30 days`}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y select-none"
        role="img"
        aria-label={`${title}, last 30 days. ${total} total.`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        // A finger lifting also "leaves"; keep the tapped day showing until the next tap.
        onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
      >
        {[0, max / 2, max].map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth={1} />
            <text x={PAD.left - 4} y={y(t) + 3} textAnchor="end" className="fill-slate text-[9px] tabular-nums">
              {t.toLocaleString()}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          if (d.value <= 0) return null;
          const x = PAD.left + i * band + (band - barW) / 2;
          const top = y(d.value);
          const h = PAD.top + plotH - top;
          const r = Math.min(4, barW / 2, h);
          // Rounded at the data end, square at the baseline.
          const path = `M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${top + h} Z`;
          return <path key={d.day} d={path} className={hover === i ? "fill-ink" : "fill-accent"} />;
        })}
        {data.length > 0 && (
          <>
            <text x={PAD.left} y={H - 4} className="fill-slate text-[9px]">{dayLabel(data[0].day)}</text>
            <text x={W - PAD.right} y={H - 4} textAnchor="end" className="fill-slate text-[9px]">Today</text>
          </>
        )}
      </svg>
    </figure>
  );
}
