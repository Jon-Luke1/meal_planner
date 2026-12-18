"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminEmail } from "@/lib/admin";

/** Owner-only: mark a feedback message done (or not). */
export async function setFeedbackDone(id: string, done: boolean): Promise<void> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!isAdminEmail(claims?.claims.email)) return;
  await createAdminClient().from("feedback").update({ done }).eq("id", id);
  revalidatePath("/analytics/feedback");
  revalidatePath("/analytics");
}
