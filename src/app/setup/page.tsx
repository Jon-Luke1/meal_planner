import { cookies } from "next/headers";
import { PENDING_INVITE_COOKIE, isInviteCode } from "@/lib/invite";
import SetupForms from "./SetupForms";

export default async function SetupPage() {
  const pending = (await cookies()).get(PENDING_INVITE_COOKIE)?.value;
  return <SetupForms inviteCode={isInviteCode(pending) ? pending : null} />;
}
