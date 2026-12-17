"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const icon = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor"
       strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

const TABS = [
  {
    href: "/", label: "Home",
    icon: icon(<><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /><path d="M10 19.5v-5h4v5" /></>),
  },
  {
    href: "/recipes", label: "Recipes",
    icon: icon(<><path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5v13c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z" /><path d="M12 6v13" /></>),
  },
  {
    href: "/discover", label: "Discover",
    icon: icon(<><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>),
  },
  {
    href: "/plan", label: "Plan",
    icon: icon(<><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>),
  },
  {
    href: "/groceries", label: "Groceries",
    icon: icon(<><path d="M3.5 10h17l-1.8 9H5.3z" /><path d="M8 10l3-5.5M16 10l-3-5.5" /><path d="M9.5 13.5v3M12 13.5v3M14.5 13.5v3" /></>),
  },
];

/** The tabs in order, for swiping between them. */
export const TAB_HREFS = TABS.map((t) => t.href);

// Must render inside <Link>: highlights the tab the moment it is tapped,
// before the next page has finished loading.
function TabContent({ label, icon, active }: { label: string; icon: ReactNode; active: boolean }) {
  const { pending } = useLinkStatus();
  const on = active || pending;
  return (
    <span className={`flex flex-col items-center gap-0.5 ${pending ? "animate-pulse" : ""}`}>
      <span
        className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
          on ? "bg-accent text-surface shadow-sm" : "text-slate"
        }`}
      >
        {icon}
      </span>
      <span className={`text-[11px] ${on ? "font-bold text-ink" : "text-slate"}`}>{label}</span>
    </span>
  );
}

export function NavBarView({ path }: { path: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      {TABS.map((t) => {
        const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            prefetch
            aria-current={active ? "page" : undefined}
            className="flex flex-1 justify-center py-2 active:bg-line/40"
          >
            <TabContent label={t.label} icon={t.icon} active={active} />
          </Link>
        );
      })}
    </nav>
  );
}

export default function NavBar() {
  return <NavBarView path={usePathname()} />;
}
