"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";

/** How long the Undo bar stays up after something is removed. */
const SHOW_MS = 6000;

type Offer = { id: number; message: string; undo: () => Promise<unknown> };
type Ctx = (message: string, undo: () => Promise<unknown>) => void;

const UndoContext = createContext<Ctx>(() => {});

/** Show "Removed X · Undo" at the bottom of the screen. A new offer replaces the previous one. */
export const useUndo = () => useContext(UndoContext);

/**
 * Wraps the app tabs. Sits outside the tab swipe area so the bar stays fixed while tabs slide,
 * and stays up when you switch tabs.
 */
export function UndoProvider({ children }: { children: React.ReactNode }) {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const next = useRef(0);

  const hideLater = useCallback((ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setOffer(null);
      setStatus(null);
    }, ms);
  }, []);

  const show = useCallback<Ctx>((message, undo) => {
    setStatus(null);
    setOffer({ id: ++next.current, message, undo });
    hideLater(SHOW_MS);
  }, [hideLater]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const doUndo = () => {
    if (!offer) return;
    clearTimeout(timer.current);
    const { undo } = offer;
    startTransition(async () => {
      try {
        await undo();
        setStatus("Restored");
      } catch {
        setStatus("Couldn’t undo that");
      }
      hideLater(1500);
    });
  };

  return (
    <UndoContext.Provider value={show}>
      {children}
      {offer && (
        <div
          key={offer.id}
          role="status"
          className="fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4"
        >
          <div className="flex w-full max-w-md items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm text-surface shadow-lg">
            <span className="min-w-0 flex-1 truncate">{status ?? offer.message}</span>
            {!status && (
              <button
                type="button"
                onClick={doUndo}
                disabled={pending}
                className="-my-1 shrink-0 rounded-lg px-3 py-1.5 font-semibold text-sand active:bg-surface/10 disabled:opacity-60"
              >
                {pending ? "Undoing…" : "Undo"}
              </button>
            )}
          </div>
        </div>
      )}
    </UndoContext.Provider>
  );
}
