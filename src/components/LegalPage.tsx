import Link from "next/link";
import { LEGAL } from "@/lib/legal";

/** Shared layout for the Terms and Privacy pages. Readable on a phone, open to everyone. */
export default function LegalPage({ title, effective = LEGAL.effective, children }: { title: string; effective?: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/" className="text-sm text-accent">← Get Groceries Get Cooking</Link>
      <h1 className="mt-2 text-3xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-slate">Effective {effective}</p>
      <article className="mt-6 flex flex-col gap-3 leading-relaxed [&_a]:text-accent [&_a]:underline [&_h2]:mt-5 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
        {children}
      </article>
      <LegalLinks className="mt-10" />
    </main>
  );
}

export function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={`flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-slate ${className}`}>
      <Link href="/terms" className="underline">Terms</Link>
      <Link href="/privacy" className="underline">Privacy</Link>
      <Link href="/terms#refunds" className="underline">Refunds</Link>
      <a href={`mailto:${LEGAL.email}`} className="underline">Contact</a>
    </nav>
  );
}
