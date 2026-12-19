import Link from "next/link";
import FindRecipes from "@/components/FindRecipes";
import PopularRecipes from "@/components/popular/PopularRecipes";

export default function DiscoverPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Discover</h1>
        <Link href="/recipes/new" className="btn-ghost">+ Add by hand</Link>
      </div>
      <p className="-mt-2 text-sm text-slate">
        When you find a recipe you like, copy its link and bring it back here to save it.
      </p>
      <FindRecipes />
      <PopularRecipes />
    </div>
  );
}
