"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { TAB_HREFS } from "@/components/NavBar";

/**
 * Swipe left or right on a main tab to go to the next or previous one. The page follows the
 * finger a little, then slides in from that side. Swipes are left alone when they start:
 * - near the screen's left or right edge (Safari's own back/forward swipe),
 * - on something that already moves sideways: grocery rows, the macro pie, sliders, text fields,
 *   or anything that scrolls sideways (like the recipe filter chips),
 * - while a dialog is open, or on inner pages (a recipe, the Kroger page).
 */

const EDGE = 24; // px from the screen edge left to the browser
const DECIDE = 10; // px of movement before deciding sideways vs. up-and-down
const SWITCH = 70; // px of sideways swipe needed to change tabs

// Direction of the last swipe, read when the next tab appears (1 = came from the right).
let lastDirection = 0;

function swipeBlocked(target: EventTarget | null): boolean {
  if (document.querySelector("dialog[open]")) return true;
  for (let el = target as Element | null; el && el !== document.body; el = el.parentElement) {
    if (el.matches('input, textarea, select, [contenteditable="true"], [role="slider"], [data-no-tab-swipe]')) {
      return true;
    }
    const style = getComputedStyle(el);
    if (style.touchAction === "none") return true;
    if ((style.overflowX === "auto" || style.overflowX === "scroll") && el.scrollWidth > el.clientWidth + 1) {
      return true;
    }
  }
  return false;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function TabSwipe({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const index = TAB_HREFS.indexOf(pathname);

  // A new tab slides in from the side it was swiped from.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.transition = "";
    el.style.transform = "";
    el.style.opacity = "";
    const dir = lastDirection;
    lastDirection = 0;
    if (dir && !reducedMotion()) {
      el.animate(
        [
          { transform: `translateX(${dir * 22}%)`, opacity: 0.2 },
          { transform: "translateX(0)", opacity: 1 },
        ],
        { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
    }
  }, [pathname]);

  useEffect(() => {
    const el = box.current;
    if (!el || index < 0) return;

    let start: { x: number; y: number } | null = null;
    let axis: "x" | "y" | null = null;
    let dx = 0;

    const neighbor = (d: number) => {
      const i = index + (d < 0 ? 1 : -1); // swiping left goes to the next tab
      return i >= 0 && i < TAB_HREFS.length ? TAB_HREFS[i] : null;
    };

    const snapBack = () => {
      el.style.transition = "transform 180ms ease-out, opacity 180ms ease-out";
      el.style.transform = "";
      el.style.opacity = "";
    };

    const onStart = (e: TouchEvent) => {
      start = null;
      axis = null;
      dx = 0;
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      if (t.clientX < EDGE || t.clientX > window.innerWidth - EDGE) return;
      if (swipeBlocked(e.target)) return;
      start = { x: t.clientX, y: t.clientY };
    };

    const onMove = (e: TouchEvent) => {
      if (!start || e.touches.length !== 1) return;
      const t = e.touches[0];
      const mx = t.clientX - start.x;
      const my = t.clientY - start.y;
      if (!axis) {
        if (Math.max(Math.abs(mx), Math.abs(my)) < DECIDE) return;
        axis = Math.abs(mx) > Math.abs(my) * 1.3 ? "x" : "y";
        if (axis === "y") {
          start = null; // an ordinary scroll
          return;
        }
      }
      e.preventDefault(); // don't scroll the page while swiping sideways
      dx = mx;
      // Follow the finger a little; barely move past the first or last tab.
      const shift = neighbor(dx) ? dx * 0.35 : dx * 0.08;
      el.style.transition = "none";
      el.style.transform = `translateX(${shift}px)`;
      el.style.opacity = String(1 - Math.min(Math.abs(shift) / 400, 0.4));
    };

    const onEnd = () => {
      if (!start || axis !== "x") {
        start = null;
        return;
      }
      start = null;
      const href = Math.abs(dx) >= SWITCH ? neighbor(dx) : null;
      if (!href) {
        snapBack();
        return;
      }
      lastDirection = dx < 0 ? 1 : -1;
      router.push(href);
    };

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", snapBack);
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", snapBack);
    };
  }, [index, router]);

  return (
    <div ref={box}>
      {children}
    </div>
  );
}
