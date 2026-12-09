import Link from "next/link";
import FindRecipes from "@/components/FindRecipes";

export default function DiscoverPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Discover</h1>
        <Link href="/recipes/new" className="btn-ghost">+ Add by hand</Link>
      </div>
      <p className="-mt-2 text-sm text-slate">
        Browse recipes on the sites you love, right in your browser. When you find one, copy its link and
        bring it back here to save it.
      </p>
      <FindRecipes />
    </div>
  );
}
