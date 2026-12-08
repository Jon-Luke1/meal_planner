import NavBar from "@/components/NavBar";
import { requireHousehold } from "@/lib/household";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireHousehold();
  return (
    <>
      <main className="mx-auto w-full max-w-2xl flex-1 p-4 pb-24">{children}</main>
      <NavBar />
    </>
  );
}
