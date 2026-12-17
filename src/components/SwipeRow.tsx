"use client";

import { useRef, useState, type ReactNode } from "react";

const DELETE_DISTANCE = 96; // px dragged left before release deletes

/** Tap = onTap. Drag left past the threshold and release = onDelete. */
export default function SwipeRow({
  onTap,
  onDelete,
  children,
}: {
  onTap: () => void;
  onDelete: () => void;
  children: ReactNode;
}) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const didDrag = useRef(false);

  function reset() {
    start.current = null;
    setDragging(false);
    setDx(0);
  }

  return (
    <div className="relative overflow-hidden rounded-xl" data-no-tab-swipe>
      <div className="absolute inset-0 flex items-center justify-end rounded-xl bg-danger pr-5 text-sm font-medium text-surface" style={{ opacity: dx < 0 ? 1 : 0 }} aria-hidden>
        Delete
      </div>
      <div
        style={{
          transform: `translateX(${dx}px)`,
          transition: dragging ? "none" : "transform 160ms ease-out",
          touchAction: "pan-y",
        }}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY };
          didDrag.current = false;
        }}
        onPointerMove={(e) => {
          if (!start.current) return;
          const ddx = e.clientX - start.current.x;
          const ddy = e.clientY - start.current.y;
          if (!didDrag.current) {
            if (Math.abs(ddx) < 8 || Math.abs(ddx) < Math.abs(ddy)) return;
            didDrag.current = true;
            setDragging(true);
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          setDx(Math.min(0, ddx));
        }}
        onPointerUp={() => {
          if (didDrag.current && dx <= -DELETE_DISTANCE) {
            setDragging(false);
            setDx(-600);
            setTimeout(onDelete, 120);
            start.current = null;
          } else {
            reset();
          }
        }}
        onPointerCancel={reset}
        onClick={() => {
          if (didDrag.current) {
            didDrag.current = false;
            return;
          }
          onTap();
        }}
      >
        {children}
      </div>
    </div>
  );
}
