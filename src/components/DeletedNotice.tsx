"use client";

import { useSearchParams } from "next/navigation";

/** Shown on the welcome page right after someone deletes their account. */
export default function DeletedNotice() {
  const deleted = useSearchParams().get("deleted") === "1";
  if (!deleted) return null;
  return (
    <p role="status" className="card w-full bg-sand/60 text-center font-medium">
      Your account has been deleted. Thanks for cooking with us.
    </p>
  );
}
