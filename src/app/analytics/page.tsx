import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminEmail } from "@/lib/admin";
import Dashboard, { type Stats } from "./Dashboard";

export const metadata: Metadata = { title: "Analytics", robots: { index: false, follow: false } };

/** Owner-only dashboard. Anyone not in ADMIN_EMAILS gets a plain "not found". */
export default async function AnalyticsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!isAdminEmail(claims?.claims.email)) notFound();

  const { data, error } = await createAdminClient().rpc("admin_stats");
  if (error || !data) {
    return (
      <main className="mx-auto max-w-3xl p-5">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="mt-3 text-danger">Couldn’t load the numbers. Has the analytics SQL been run? ({error?.message})</p>
      </main>
    );
  }
  return <Dashboard s={data as Stats} />;
}
