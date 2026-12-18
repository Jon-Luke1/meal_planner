import Link from "next/link";
import NavBar from "@/components/NavBar";
import Wordmark, { APP_NAME } from "@/components/Wordmark";
import { UndoProvider } from "@/components/Undo";
import TabSwipe from "@/components/TabSwipe";
import { requireHousehold } from "@/lib/household";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Sends people without a household to setup. The Free plan never expires, so there's no banner.
  await requireHousehold();
  return (
    <>
      <UndoProvider>
      <main className="mx-auto w-full max-w-2xl flex-1 overflow-x-clip p-4 pb-24">
        {/* The logo sits above every tab, outside the swipe area so it stays put while tabs slide. */}
        <header className="flex justify-center pb-6 pt-4">
          <Link href="/" aria-label={`${APP_NAME} home`}><Wordmark /></Link>
        </header>
        <TabSwipe>{children}</TabSwipe>
      </main>
      <NavBar />
      </UndoProvider>
    </>
  );
}
