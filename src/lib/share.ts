export const PENDING_SHARE_COOKIE = "pending_share";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isShareToken = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

export type SharedRecipe = {
  title: string;
  description: string | null;
  servings: number;
  prep_minutes: number | null;
  cook_minutes: number | null;
  instructions: string | null;
  source_url: string | null;
  image_url: string | null;
  tags: string[];
  ingredients: { name: string; quantity: number | null; unit: string | null }[];
};
