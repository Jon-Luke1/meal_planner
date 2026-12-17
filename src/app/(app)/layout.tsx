import Link from "next/link";
import NavBar from "@/components/NavBar";
import TabSwipe from "@/components/TabSwipe";
import { requireHousehold } from "@/lib/household";
import { accessFor, needsSubscription } from "@/lib/billing";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { household } = await requireHousehold();
  // Soft enforcement: after the trial, everything still works, with a reminder on every page.
  const access = accessFor(household);
  const nudge = needsSubscription(access);
  return (
    <>
      {nudge && (
        <div className="sticky top-0 z-30 border-b border-line bg-sand/95 backdrop-blur" role="status">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-2 text-sm">
            <span>{access.kind === "expired" && access.lapsed ? "Your plan has ended." : "Your free trial has ended."} Subscribe to keep going.</span>
            <Link href="/billing" className="btn shrink-0 !px-3 !py-1 text-sm">See plans</Link>
          </div>
        </div>
      )}
      <main className="mx-auto w-full max-w-2xl flex-1 overflow-x-clip p-4 pb-24">
        <TabSwipe>{children}</TabSwipe>
      </main>
      <NavBar />
    </>
  );
}
