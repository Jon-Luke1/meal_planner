"use client";

import { useState, useSyncExternalStore } from "react";

/**
 * "Add to Home Screen" guide. Hidden once the app runs from the Home Screen. Shows steps that
 * match the phone: Safari on iPhone/iPad, other iPhone browsers, in-app browsers (Instagram,
 * Facebook… can't install, so open in Safari first), and Android, where Chrome's own install
 * dialog is offered when it's available. "Not now" shrinks it to a one-line link.
 */

type Platform = "unknown" | "installed" | "ios-safari" | "ios-other" | "in-app" | "android" | "other";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Chrome on Android fires this when the app can be installed; keep it for the Install button.
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

const DISMISS_KEY = "install_prompt_dismissed";

function detect(): Platform {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (/FBAN|FBAV|Instagram|Line\/|Twitter|LinkedInApp|Snapchat|Pinterest|GSA\//.test(ua)) return "in-app";
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? "ios-other" : "ios-safari";
  if (/Android/.test(ua)) return "android";
  return "other";
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="inline h-[1.1em] w-[1.1em] -translate-y-px align-middle" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </svg>
  );
}

/** Safari's menu button on newer iPhones: three lines, the bottom one shorter. */
function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="inline h-[1.1em] w-[1.1em] -translate-y-px align-middle" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  );
}

function Steps({ platform, canPrompt, onInstall }: { platform: Platform; canPrompt: boolean; onInstall: () => void }) {
  switch (platform) {
    case "ios-safari":
      return (
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
          <li>
            Tap Safari’s <strong>menu</strong> button <MenuIcon /> at the bottom of the screen, then{" "}
            <strong>Share</strong> <ShareIcon />. (On older iPhones, tap <strong>Share</strong> <ShareIcon /> in the
            toolbar.)
          </li>
          <li>
            Scroll down and tap <strong>Add to Home Screen</strong>. If it isn’t there, tap <strong>View More</strong>{" "}
            first.
          </li>
          <li>Tap <strong>Add</strong>. Look for the Groceries icon on your Home Screen.</li>
        </ol>
      );
    case "ios-other":
      return (
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
          <li>Tap the <strong>Share</strong> button <ShareIcon /> (next to the address bar, or in the browser’s menu).</li>
          <li>Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li>
          <li>Doesn’t show up? Open <strong>groceries.cooking</strong> in Safari and do it from there.</li>
        </ol>
      );
    case "in-app":
      return (
        <p className="text-sm">
          You’re in another app’s browser, which can’t add it. Tap <strong>•••</strong> (or the compass icon) and choose{" "}
          <strong>Open in Safari</strong> or <strong>Open in browser</strong>, then come back to this page.
        </p>
      );
    case "android":
      return canPrompt ? (
        <button type="button" className="btn w-full" onClick={onInstall}>📲 Install the app</button>
      ) : (
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
          <li>Tap the <strong>⋮</strong> menu in Chrome’s top corner.</li>
          <li>Tap <strong>Add to Home screen</strong> (or <strong>Install app</strong>), then <strong>Install</strong>.</li>
        </ol>
      );
    default:
      return canPrompt ? (
        <button type="button" className="btn w-full" onClick={onInstall}>Install the app</button>
      ) : (
        <p className="text-sm">On your phone, open <strong>groceries.cooking</strong> and add it to your Home Screen from the browser’s Share or ⋮ menu.</p>
      );
  }
}

export default function InstallPrompt() {
  const platform = useSyncExternalStore(subscribe, detect, () => "unknown" as Platform);
  const canPrompt = useSyncExternalStore(subscribe, () => deferred !== null, () => false);
  const storedDismissed = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(DISMISS_KEY) === "1",
    () => false,
  );
  const [open, setOpen] = useState<boolean | null>(null);
  const expanded = open ?? !storedDismissed;

  // Nothing to do once installed; computers just get the one-line hint.
  if (platform === "unknown" || platform === "installed") return null;

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice.catch(() => null);
    deferred = null;
    notify();
  }

  if (!expanded) {
    return (
      <button type="button" className="self-center text-sm text-accent underline" onClick={() => setOpen(true)}>
        📲 Add Groceries to your Home Screen
      </button>
    );
  }

  return (
    <section className="card flex flex-col gap-3" aria-labelledby="install">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/apple-touch-icon.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl shadow-sm" />
        <div>
          <h2 id="install" className="font-display text-lg font-semibold">Add it to your Home Screen</h2>
          <p className="text-sm text-slate">It opens full-screen like an app, ready in the store aisle.</p>
        </div>
      </div>
      <Steps platform={platform} canPrompt={canPrompt} onInstall={install} />
      <button
        type="button"
        className="self-end text-sm text-slate underline"
        onClick={() => {
          localStorage.setItem(DISMISS_KEY, "1");
          setOpen(false);
        }}
      >
        Not now
      </button>
    </section>
  );
}
