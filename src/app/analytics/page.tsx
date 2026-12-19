import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminEmail } from "@/lib/admin";
import Dashboard, { type ImportStats, type Stats } from "./Dashboard";

export const metadata: Metadata = { title: "Analytics", robots: { index: false, follow: false } };

/** Owner-only dashboard. Anyone not in ADMIN_EMAILS gets a plain "not found". */
export default async function AnalyticsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!isAdminEmail(claims?.claims.email)) notFound();

  const admin = createAdminClient();
  const [{ data, error }, { count: openFeedback }, { data: imports }] = await Promise.all([
    admin.rpc("admin_stats"),
    admin.from("feedback").select("id", { count: "exact", head: true }).eq("done", false),
    admin.rpc("import_stats"),
  ]);
  if (error || !data) {
    return (
      <main className="mx-auto max-w-3xl p-5">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="mt-3 text-danger">Couldn’t load the numbers. Has the analytics SQL been run? ({error?.message})</p>
      </main>
    );
  }
  return <Dashboard s={data as Stats} openFeedback={openFeedback ?? 0} imports={(imports as ImportStats | null) ?? null} />;
}
