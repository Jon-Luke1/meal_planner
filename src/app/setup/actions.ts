"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function createHousehold(_: string | null, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_household", {
    household_name: String(formData.get("name") || "Our household"),
  });
  if (error) return error.message;
  redirect("/");
}

export async function joinHousehold(_: string | null, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("join_household", {
    code: String(formData.get("code")),
  });
  if (error) return error.message;
  redirect("/");
}
