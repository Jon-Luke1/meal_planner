import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { krogerConfigured, searchProducts, type KrogerProduct } from "@/lib/kroger";
import { getKrogerAccount } from "@/lib/kroger-account";
import { groceryLines } from "@/lib/grocery-lines";
import { isStaple } from "@/lib/combine";
import StorePicker from "@/components/kroger/StorePicker";
import KrogerReview, { type ReviewLine } from "@/components/kroger/KrogerReview";

const ERRORS: Record<string, string> = {
  connect: "Kroger sign-in didn't finish. Try connecting again.",
  save: "Connected to Kroger, but saving the link failed. Try again.",
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/groceries" className="inline-flex w-fit items-center gap-1 text-sm text-accent">
        <span aria-hidden>←</span> Grocery list
      </Link>
      <h1 className="text-2xl font-bold">Send to Kroger</h1>
      {children}
    </div>
  );
}

/** Run with at most `n` searches in flight. */
async function mapLimited<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export default async function KrogerPage({ searchParams }: PageProps<"/groceries/kroger">) {
  const { error } = await searchParams;
  const message = typeof error === "string" ? ERRORS[error] : undefined;

  if (!krogerConfigured()) {
    return (
      <Shell>
        <p className="card text-slate">
          Kroger isn&apos;t set up yet. Add <code>KROGER_CLIENT_ID</code> and <code>KROGER_CLIENT_SECRET</code> in Vercel, then redeploy.
        </p>
      </Shell>
    );
  }

  const supabase = await createClient();
  const account = await getKrogerAccount(supabase);

  if (!account?.refresh_token) {
    return (
      <Shell>
        <section className="card flex flex-col gap-3">
          <p>
            Link your Kroger account once, and the app can put your grocery list straight into your Kroger cart for pickup
            or delivery. Works with Kroger, Ralphs, Fred Meyer, King Soopers, Fry&apos;s, Smith&apos;s, Harris Teeter and other
            Kroger stores.
          </p>
          <p className="text-sm text-slate">You&apos;ll sign in on Kroger&apos;s own site. The app never sees your Kroger password or payment details.</p>
          {/* A plain link: this starts a redirect to Kroger, not an in-app page. */}
          <a href="/api/kroger/connect" className="btn">Connect Kroger account</a>
          {message && <p className="text-sm text-danger" role="alert">{message}</p>}
        </section>
      </Shell>
    );
  }

  if (!account.location_id) {
    return (
      <Shell>
        <StorePicker />
      </Shell>
    );
  }

  const [{ data: items }, { data: choices }] = await Promise.all([
    supabase.from("grocery_items").select("id, name, quantity, unit, checked").eq("checked", false).order("created_at"),
    supabase.from("kroger_product_choices").select("item_key, upc, description, brand, size, image_url"),
  ]);
  const remembered = new Map((choices ?? []).map((c) => [c.item_key, c]));
  const lines = groceryLines((items ?? []).map((i) => ({ ...i, quantity: i.quantity == null ? null : Number(i.quantity) })));

  const looked = await mapLimited(lines, 5, async (l): Promise<{ line: ReviewLine; failed: boolean }> => {
    const one = l.amounts.length === 1 ? l.amounts[0] : null;
    // "3 yellow onions" → 3; anything measured ("2 lb chicken") → 1 package to start.
    const quantity = one && one.quantity && !one.unit ? Math.max(1, Math.ceil(one.quantity)) : 1;
    const saved = remembered.get(l.base);
    let product: KrogerProduct | null = saved
      ? { upc: saved.upc, description: saved.description ?? "", brand: saved.brand ?? "", size: saved.size ?? "", imageUrl: saved.image_url, price: null, regularPrice: null, pickup: true }
      : null;
    let failed = false;
    if (!product) {
      try {
        product = (await searchProducts(l.base, account.location_id!, 1))[0] ?? null;
      } catch {
        failed = true;
      }
    }
    return { line: { key: l.base, label: l.label, staple: isStaple(l.name), quantity, product, remembered: Boolean(saved) }, failed };
  });
  const reviewLines = looked.map((x) => x.line);
  const searchFailed = looked.some((x) => x.failed);

  return (
    <Shell>
      {reviewLines.length ? (
        <KrogerReview lines={reviewLines} storeName={account.location_name ?? "your store"} searchFailed={searchFailed} />
      ) : (
        <p className="card text-slate">Your grocery list is empty, so there&apos;s nothing to send yet.</p>
      )}
    </Shell>
  );
}
