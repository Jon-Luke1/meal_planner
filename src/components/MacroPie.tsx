"use client";

import { useRef, useState } from "react";
import { MACRO_STEP, type MacroSplit } from "@/lib/macros";

const SLICES = [
  { key: "protein", label: "Protein", color: "#6a6f63", text: "#ffffff" },
  { key: "carbs", label: "Carbs", color: "#9f907f", text: "#ffffff" },
  { key: "fat", label: "Fat", color: "#d9cbbb", text: "#2f3130" },
] as const;

const SIZE = 180;
const C = SIZE / 2;
const R = 72;
const mod = (n: number) => ((n % 100) + 100) % 100;

/** Percent around the circle (0 at the top, clockwise) → point at radius r. */
function point(pct: number, r: number): [number, number] {
  const a = (pct / 100) * 2 * Math.PI;
  return [C + r * Math.sin(a), C - r * Math.cos(a)];
}

function slicePath(start: number, length: number): string {
  const [x1, y1] = point(start, R);
  const [x2, y2] = point(start + length, R);
  return `M${C},${C} L${x1},${y1} A${R},${R} 0 ${length > 50 ? 1 : 0} 1 ${x2},${y2} Z`;
}

/**
 * A pie of calorie shares with a handle on each of the three edges. Dragging a handle moves
 * that edge between its two neighbours in 5% steps; every slice keeps at least 5%.
 * Handles are sliders too: arrow keys move them 5% at a time.
 */
export default function MacroPie({ value, onChange }: { value: MacroSplit; onChange: (v: MacroSplit) => void }) {
  // Where each slice starts (protein, carbs, fat), in percent around the circle.
  const [edges, setEdges] = useState<[number, number, number]>(() => [
    0,
    value.protein,
    value.protein + value.carbs,
  ]);
  const svg = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState<number | null>(null);

  const lengths = edges.map((e, i) => mod(edges[(i + 1) % 3] - e) || 100);

  function move(i: number, wanted: number) {
    const prev = edges[(i + 2) % 3];
    const room = mod(edges[(i + 1) % 3] - prev) || 100; // the two slices this edge sits between
    const lo = MACRO_STEP, hi = room - MACRO_STEP;
    let d = mod(Math.round(wanted / MACRO_STEP) * MACRO_STEP - prev);
    if (d < lo || d > hi) {
      // Off the end: stick to whichever limit is nearer around the circle.
      const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 100 - Math.abs(a - b));
      d = gap(d, lo) <= gap(d, hi) ? lo : hi;
    }
    const next = [...edges] as [number, number, number];
    next[i] = mod(prev + d);
    if (next[i] === edges[i]) return;
    setEdges(next);
    const len = next.map((e, j) => mod(next[(j + 1) % 3] - e) || 100);
    onChange({ protein: len[0], carbs: len[1], fat: len[2] });
  }

  function pointerPct(e: React.PointerEvent) {
    const box = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * SIZE - C;
    const y = ((e.clientY - box.top) / box.height) * SIZE - C;
    return mod((Math.atan2(x, -y) / (2 * Math.PI)) * 100);
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
      <svg
        ref={svg}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        data-no-tab-swipe
        className="h-44 w-44 shrink-0 touch-none select-none"
        onPointerMove={(e) => dragging !== null && move(dragging, pointerPct(e))}
        onPointerUp={() => setDragging(null)}
        onPointerCancel={() => setDragging(null)}
      >
        {SLICES.map((s, i) => {
          const [lx, ly] = point(edges[i] + lengths[i] / 2, R * 0.6);
          return (
            <g key={s.key}>
              <path d={slicePath(edges[i], lengths[i])} fill={s.color} stroke="#f9f6f1" strokeWidth="1.5" />
              {lengths[i] >= 10 && <text x={lx} y={ly} textAnchor="middle" dominantBaseline="central" fill={s.text} className="text-[13px] font-semibold">
                {lengths[i]}%
              </text>}
            </g>
          );
        })}
        {edges.map((e, i) => {
          const [hx, hy] = point(e, R);
          const before = SLICES[(i + 2) % 3], after = SLICES[i];
          return (
            <g
              key={i}
              role="slider"
              tabIndex={0}
              aria-label={`${before.label} and ${after.label.toLowerCase()} split`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={lengths[(i + 2) % 3]}
              aria-valuetext={`${before.label} ${lengths[(i + 2) % 3]}%, ${after.label.toLowerCase()} ${lengths[i]}%`}
              className="cursor-grab outline-none focus-visible:[&>circle:last-child]:stroke-ink"
              onPointerDown={(ev) => {
                ev.preventDefault();
                svg.current!.setPointerCapture(ev.pointerId);
                setDragging(i);
              }}
              onKeyDown={(ev) => {
                const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key];
                if (!step) return;
                ev.preventDefault();
                move(i, e + step * MACRO_STEP);
              }}
            >
              {/* big invisible target so it's easy to grab with a thumb */}
              <circle cx={hx} cy={hy} r="16" fill="transparent" />
              <circle cx={hx} cy={hy} r={dragging === i ? 9 : 7.5} fill="#ffffff" stroke="#2f3130" strokeWidth="2" />
            </g>
          );
        })}
      </svg>
      <ul className="flex flex-col gap-1.5 text-sm">
        {SLICES.map((s, i) => (
          <li key={s.key} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm border border-line" style={{ background: s.color }} aria-hidden />
            <span className="w-14">{s.label}</span>
            <span className="font-semibold tabular-nums">{lengths[i]}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
