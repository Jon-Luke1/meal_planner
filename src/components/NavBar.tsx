"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/recipes", label: "Recipes", icon: "📖" },
  { href: "/plan", label: "Plan", icon: "📅" },
  { href: "/groceries", label: "Groceries", icon: "🛒" },
];

export default function NavBar() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-stone-800 dark:bg-stone-950">
      {TABS.map((t) => {
        const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`flex flex-1 flex-col items-center py-2 text-xs ${active ? "font-semibold text-green-600" : "text-stone-500"}`}
          >
            <span className="text-xl">{t.icon}</span>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
