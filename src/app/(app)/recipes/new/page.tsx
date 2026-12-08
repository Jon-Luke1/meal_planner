import NewRecipeForm from "./NewRecipeForm";
import { firstUrl } from "@/lib/links";

/**
 * `?url=` comes from "Import copied link"; `url`/`text`/`title` also come from the
 * Android share sheet (manifest share_target), which often puts the link inside `text`.
 */
export default async function NewRecipePage({ searchParams }: PageProps<"/recipes/new">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const initialUrl = firstUrl(one(sp.url), one(sp.text), one(sp.title)) ?? undefined;
  return <NewRecipeForm key={initialUrl} initialUrl={initialUrl} />;
}
