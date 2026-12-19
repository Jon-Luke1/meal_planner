import Link from "next/link";
import { PLANS } from "@/lib/billing";
import ColumnChart from "./ColumnChart";

type Count = { d1: number; d7: number; d30: number };
type Day = {
  day: string; visits: number; signups: number; households: number;
  active_users: number; recipes: number; grocery_items: number;
};
export type Stats = {
  generated_at: string;
  totals: { users: number; users_confirmed: number; households: number; recipes: number; visits_30d: number; signups_30d: number };
  active_users: Count;
  active_households: Count;
  daily: Day[];
  funnel: { households: number; active_7d: number; with_recipe: number; paying: number };
  plans: Record<string, number> | null;
  canceling: number;
  free_full: number;
  free_near: number;
  sources: { source: string; households: number; active_7d: number; paying: number }[];
  visit_sources: { source: string; visits: number }[];
  pages: { path: string; visits: number }[];
  engagement: {
    with_recipe: number; with_plan: number; with_groceries: number; imported_recipes: number;
    share_links: number; kroger_connected: number; multi_member: number; avg_recipes: number | null;
  };
  retention: { cohort: number; returned: number };
  recent: { created_at: string; email: string; last_seen: string | null; household: string | null; plan: string | null; recipes: number | null; source: string | null }[];
};

const TZ = "America/New_York";
const n = (v: number | null | undefined) => (v ?? 0).toLocaleString();
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "–";
const date = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: TZ, month: "short", day: "numeric" });

const PLAN_LABELS: Record<string, string> = {
  free: "Free", monthly: "Unlimited · monthly", yearly: "Unlimited · yearly",
  past_due: "Payment problem", gift: "Gifted Unlimited", founder: "Founder",
};

/** From import_stats(): how "Import Recipe Link" went over the last 30 days. */
export type ImportStats = {
  totals: { attempts: number; ok: number; partial: number; failed: number };
  sites: { host: string; attempts: number; ok: number; partial: number; failed: number; blocked: number }[];
  recent: { created_at: string; host: string; url: string | null; status: string; missing: string[]; error: string | null }[];
};

const IMPORT_STATUS: Record<string, string> = {
  partial: "Partial", no_recipe: "No recipe found", blocked: "Blocked by site", error: "Error",
};

export default function Dashboard({ s, openFeedback = 0, imports = null }: { s: Stats; openFeedback?: number; imports?: ImportStats | null }) {
  const plans = s.plans ?? {};
  const mrr = (plans.monthly ?? 0) * 3.99 + ((plans.yearly ?? 0) * 29) / 12;
  const paying = (plans.monthly ?? 0) + (plans.yearly ?? 0) + (plans.past_due ?? 0);
  const series = (key: keyof Omit<Day, "day">) => s.daily.map((d) => ({ day: d.day, value: Number(d[key]) }));

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
      <header>
        <Link href="/" className="text-sm text-accent">← Back to the app</Link>
        <h1 className="mt-1 text-2xl font-bold">Analytics</h1>
        <p className="text-sm text-slate">Updated {when(s.generated_at)} · days in US Eastern time · only you can see this page</p>
        <Link href="/analytics/feedback" className="btn-ghost mt-3 w-full">
          Feedback{openFeedback ? ` · ${openFeedback} open` : ""}
        </Link>
      </header>

      <Section title="People">
        <Tiles>
          <Tile label="Users" value={n(s.totals.users)} note={`${n(s.totals.users_confirmed)} confirmed email`} />
          <Tile label="Households" value={n(s.totals.households)} note={`${n(s.engagement.multi_member)} with 2+ people`} />
          <Tile label="Sign-ups, 30 days" value={n(s.totals.signups_30d)} />
          <Tile label="Visits, 30 days" value={n(s.totals.visits_30d)} note="Signed-out visits to public pages" />
        </Tiles>
      </Section>

      <Section title="Active users" note="Used the app, or signed in, in the time shown">
        <Tiles>
          <Tile label="Last 24 hours" value={n(s.active_users.d1)} note={`${n(s.active_households.d1)} households`} />
          <Tile label="Last 7 days" value={n(s.active_users.d7)} note={`${n(s.active_households.d7)} households`} />
          <Tile label="Last 30 days" value={n(s.active_users.d30)} note={`${n(s.active_households.d30)} households`} />
          <Tile
            label="Came back"
            value={pct(s.retention.returned, s.retention.cohort)}
            note={`${n(s.retention.returned)} of ${n(s.retention.cohort)} who joined 8–37 days ago used it this week`}
          />
        </Tiles>
      </Section>

      <Section title="Last 30 days">
        <div className="grid gap-3 sm:grid-cols-2">
          <ColumnChart title="Visits" unit="visits" data={series("visits")} />
          <ColumnChart title="Sign-ups" unit="sign-ups" data={series("signups")} />
          <ColumnChart title="Daily active users" unit="people" data={series("active_users")} />
          <ColumnChart title="New households" unit="households" data={series("households")} />
          <ColumnChart title="Recipes added" unit="recipes" data={series("recipes")} />
          <ColumnChart title="Grocery items added" unit="items" data={series("grocery_items")} />
        </div>
        <details className="card text-sm">
          <summary className="cursor-pointer font-medium">Show as a table</summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-right tabular-nums">
              <thead className="text-slate">
                <tr>
                  <th className="text-left font-medium">Day</th><th className="font-medium">Visits</th><th className="font-medium">Sign-ups</th>
                  <th className="font-medium">Active</th><th className="font-medium">Households</th><th className="font-medium">Recipes</th><th className="font-medium">Items</th>
                </tr>
              </thead>
              <tbody>
                {[...s.daily].reverse().map((d) => (
                  <tr key={d.day} className="border-t border-line">
                    <td className="py-1 text-left">{new Date(`${d.day}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</td>
                    <td>{d.visits}</td><td>{d.signups}</td><td>{d.active_users}</td><td>{d.households}</td><td>{d.recipes}</td><td>{d.grocery_items}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Section>

      <Section title="Funnel" note="Visits and sign-ups in the last 30 days, then what the households created in that time did">
        <Funnel
          steps={[
            ["Visits to public pages", s.totals.visits_30d],
            ["Sign-ups", s.totals.signups_30d],
            ["New households", s.funnel.households],
            ["Saved a recipe", s.funnel.with_recipe],
            ["Active this week", s.funnel.active_7d],
            ["Paying", s.funnel.paying],
          ]}
        />
      </Section>

      <Section title="Plans">
        <Tiles>
          <Tile label="Paying households" value={n(paying)} note={s.canceling ? `${n(s.canceling)} cancelled, ending soon` : undefined} />
          <Tile label="Monthly revenue (est.)" value={`$${mrr.toFixed(2)}`} note={`${PLANS.monthly.price}/mo and ${PLANS.yearly.price}/yr ÷ 12, before Stripe fees`} />
          <Tile label="Free, recipe box full" value={n(s.free_full)} note="Most likely to upgrade" />
          <Tile label="Free, 1–2 spots left" value={n(s.free_near)} note="Close to the limit" />
        </Tiles>
        <Bars rows={Object.keys(PLAN_LABELS).filter((k) => plans[k]).map((k) => [PLAN_LABELS[k], plans[k]])} />
      </Section>

      <Section title="Where people come from">
        <div className="grid gap-3 sm:grid-cols-2">
          <Table
            title="Households by sign-up source"
            head={["Source", "Households", "Active 7d", "Paying"]}
            rows={s.sources.map((r) => [r.source, n(r.households), n(r.active_7d), n(r.paying)])}
          />
          <Table
            title="Visits by source, 30 days"
            head={["Source", "Visits"]}
            rows={s.visit_sources.map((r) => [r.source, n(r.visits)])}
          />
        </div>
        <Table title="Visits by page, 30 days" head={["Page", "Visits"]} rows={s.pages.map((r) => [r.path, n(r.visits)])} />
      </Section>

      <Section title="How households use it">
        <Tiles>
          <Tile label="Saved a recipe" value={pct(s.engagement.with_recipe, s.totals.households)} note={`${n(s.engagement.with_recipe)} households · ${s.engagement.avg_recipes ?? 0} recipes on average`} />
          <Tile label="Planned a meal" value={pct(s.engagement.with_plan, s.totals.households)} note={`${n(s.engagement.with_plan)} households`} />
          <Tile label="Used the grocery list" value={pct(s.engagement.with_groceries, s.totals.households)} note={`${n(s.engagement.with_groceries)} households`} />
          <Tile label="Recipes" value={n(s.totals.recipes)} note={`${n(s.engagement.imported_recipes)} imported from a link`} />
          <Tile label="Recipe share links" value={n(s.engagement.share_links)} />
          <Tile label="Kroger connected" value={n(s.engagement.kroger_connected)} note="People" />
        </Tiles>
      </Section>

      {imports && (
        <Section title="Recipe imports, 30 days" note="How Import Recipe Link went, by website. Partial means it came in without ingredients, steps or a photo.">
          <Tiles>
            <Tile label="Imports" value={n(imports.totals.attempts)} />
            <Tile label="Worked fully" value={pct(imports.totals.ok, imports.totals.attempts)} note={`${n(imports.totals.ok)} imports`} />
            <Tile label="Partial" value={n(imports.totals.partial)} note="Something missing" />
            <Tile label="Failed" value={n(imports.totals.failed)} note="Blocked, no recipe found or an error" />
          </Tiles>
          <Table
            title="By website (most problems first)"
            head={["Website", "Imports", "Worked", "Partial", "Failed", "Blocked"]}
            rows={imports.sites.map((r) => [r.host, n(r.attempts), n(r.ok), n(r.partial), n(r.failed), n(r.blocked)])}
          />
          <Table
            title="Latest problems"
            head={["When", "Website", "What happened", "Page"]}
            rows={imports.recent.map((r) => [
              when(r.created_at), r.host,
              r.status === "partial" ? `Missing ${r.missing.filter((m) => ["ingredients", "instructions", "photo"].includes(m)).join(", ")}` : `${IMPORT_STATUS[r.status] ?? r.status}${r.error && r.status === "error" ? `: ${r.error}` : ""}`,
              r.url ? r.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60) : "–",
            ])}
          />
        </Section>
      )}

      <Section title="Newest sign-ups">
        <Table
          head={["Joined", "Email", "Household", "Plan", "Recipes", "Source", "Last seen"]}
          rows={s.recent.map((r) => [
            date(r.created_at), r.email, r.household ?? "(no household yet)",
            r.plan ? PLAN_LABELS[r.plan] ?? r.plan : "–", r.recipes == null ? "–" : n(r.recipes), r.source ?? "–", when(r.last_seen),
          ])}
        />
      </Section>
    </main>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        {note && <p className="text-sm text-slate">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Tiles({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{children}</div>;
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="card flex flex-col gap-0.5 !p-3">
      <span className="text-sm text-slate">{label}</span>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
      {note && <span className="text-xs text-slate">{note}</span>}
    </div>
  );
}

/** Horizontal bars, one color, each labeled with its number at the tip. */
function Bars({ rows }: { rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, v]) => v));
  return (
    <div className="card flex flex-col gap-2">
      {rows.map(([label, v]) => (
        <div key={label} className="grid grid-cols-[minmax(0,10rem)_1fr] items-center gap-3 text-sm">
          <span className="truncate text-slate">{label}</span>
          <span className="flex items-center gap-2">
            {v > 0 && <span className="h-3 rounded-r bg-accent" style={{ width: `${Math.max(1, (v / max) * 85)}%` }} />}
            <span className="tabular-nums">{v.toLocaleString()}</span>
          </span>
        </div>
      ))}
      {!rows.length && <p className="text-sm text-slate">Nothing yet.</p>}
    </div>
  );
}

/**
 * Each step with its share of the step before. Visits dwarf everything after them, so the bars are
 * scaled from sign-ups down and visits are shown as a number only.
 */
function Funnel({ steps }: { steps: [string, number][] }) {
  const max = Math.max(1, ...steps.slice(1).map(([, v]) => v));
  return (
    <div className="card flex flex-col gap-2">
      {steps.map(([label, v], i) => (
        <div key={label} className="grid grid-cols-[minmax(0,9rem)_1fr_3.5rem] items-center gap-3 text-sm">
          <span className="truncate text-slate">{label}</span>
          <span className="flex items-center gap-2">
            {i > 0 && v > 0 && <span className="h-3 rounded-r bg-accent" style={{ width: `${Math.max(1, (v / max) * 80)}%` }} />}
            <span className="tabular-nums">{v.toLocaleString()}</span>
          </span>
          <span className="text-right text-xs tabular-nums text-slate">{i > 0 ? pct(v, steps[i - 1][1]) : ""}</span>
        </div>
      ))}
      <p className="text-xs text-slate">The right column is each step as a share of the one above it.</p>
    </div>
  );
}

function Table({ title, head, rows }: { title?: string; head: string[]; rows: string[][] }) {
  // Numbers line up on the right; words stay on the left.
  const numeric = head.map((_, i) => rows.length > 0 && rows.every((r) => /^[\d,.$%–]+$/.test(r[i] ?? "")));
  return (
    <div className="card flex flex-col gap-2 text-sm">
      {title && <h3 className="font-semibold">{title}</h3>}
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap">
            <thead className="text-slate">
              <tr>{head.map((h, i) => <th key={h} className={`pr-3 font-medium ${numeric[i] ? "text-right" : "text-left"}`}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, j) => (
                <tr key={j} className="border-t border-line">
                  {r.map((c, i) => <td key={i} className={`py-1 pr-3 ${numeric[i] ? "text-right tabular-nums" : "text-left"}`}>{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-slate">Nothing yet.</p>
      )}
    </div>
  );
}
