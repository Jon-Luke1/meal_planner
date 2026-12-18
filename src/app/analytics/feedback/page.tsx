import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminEmail } from "@/lib/admin";
import { setFeedbackDone } from "../actions";

export const metadata: Metadata = { title: "Feedback", robots: { index: false, follow: false } };

const KIND: Record<string, string> = { idea: "💡 Idea", problem: "🐞 Problem", other: "💬 Other" };
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Owner-only list of messages sent with Home → Account → Share feedback. */
export default async function FeedbackPage({ searchParams }: PageProps<"/analytics/feedback">) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!isAdminEmail(claims?.claims.email)) notFound();

  const showDone = (await searchParams).all === "1";
  let query = createAdminClient()
    .from("feedback")
    .select("id, created_at, email, kind, message, done, households(name)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (!showDone) query = query.eq("done", false);
  const { data, error } = await query;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <header>
        <Link href="/analytics" className="text-sm text-accent">← Analytics</Link>
        <h1 className="mt-1 text-2xl font-bold">Feedback</h1>
        <p className="text-sm text-slate">
          {showDone ? "All messages. " : "Open messages. "}
          <Link href={showDone ? "/analytics/feedback" : "/analytics/feedback?all=1"} className="text-accent underline">
            {showDone ? "Show open only" : "Show done ones too"}
          </Link>
        </p>
      </header>
      {error && <p className="text-danger">Couldn’t load feedback. Has the feedback SQL been run? ({error.message})</p>}
      {!error && !data?.length && <p className="card text-slate">{showDone ? "No feedback yet." : "Nothing open. 🎉"}</p>}
      {data?.map((f) => {
        const h = Array.isArray(f.households) ? f.households[0] : f.households;
        const subject = encodeURIComponent("Re: your feedback on Get Groceries Get Cooking");
        return (
          <article key={f.id} className={`card flex flex-col gap-2 ${f.done ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm text-slate">
              <span className="font-medium text-ink">{KIND[f.kind] ?? f.kind}</span>
              <span>{when(f.created_at)}</span>
            </div>
            <p className="whitespace-pre-wrap break-words">{f.message}</p>
            <p className="text-sm text-slate">
              {f.email ?? "Unknown sender"}{h?.name ? ` · ${h.name}` : ""}
            </p>
            <div className="flex gap-2">
              {f.email && <a href={`mailto:${f.email}?subject=${subject}`} className="btn-ghost flex-1">Reply by email</a>}
              <form action={setFeedbackDone.bind(null, f.id, !f.done)} className="flex-1">
                <button className="btn-ghost w-full">{f.done ? "Reopen" : "Mark done"}</button>
              </form>
            </div>
          </article>
        );
      })}
    </main>
  );
}
