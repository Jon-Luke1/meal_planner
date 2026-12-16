import { cookies } from "next/headers";
import { PENDING_INVITE_COOKIE, isInviteCode } from "@/lib/invite";
import { PENDING_GIFT_COOKIE, isGiftCode } from "@/lib/gift";
import SetupForms from "./SetupForms";

export default async function SetupPage({ searchParams }: PageProps<"/setup">) {
  const jar = await cookies();
  const pending = jar.get(PENDING_INVITE_COOKIE)?.value;
  // A gift link: from the URL (opened while signed in) or remembered from sign-up.
  const { gift: fromUrl } = await searchParams;
  const gift = isGiftCode(fromUrl) ? fromUrl : jar.get(PENDING_GIFT_COOKIE)?.value;
  return <SetupForms inviteCode={isInviteCode(pending) ? pending : null} giftCode={isGiftCode(gift) ? gift : null} />;
}
