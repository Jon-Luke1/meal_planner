# Get Groceries Get Cooking

www.Groceries.Cooking

A shared web app for planning meals, storing recipes and managing groceries. Built for two people on their phones.

**Stack:** Next.js (App Router, TypeScript, Tailwind) · Supabase (Postgres, Auth, row-level security)

## Features
- Email/password login; two accounts share one **household** via an invite code
- **Recipes** with ingredients (type `2 cups flour`, one per line), instructions, tags
- **Weekly meal plan** (breakfast/lunch/dinner/snack per day)
- **Grocery list** generated from the week's plan (merges duplicate items), plus manual items, tap to check off
- Installable on a phone (PWA: "Add to Home Screen")
- Grocery list grouped by store section, with icons, swipe-to-delete, quick-add suggestions that learn your frequent items, and a confirmed "clear list"
- Recipe import from a URL; recipe photos on Home and Plan
- Export planned meals to Google Calendar (per-meal link or .ics file)
- Database table for **pantry inventory** exists; the UI is not built yet

## Setup

1. **Create a Supabase project** (supabase.com → New project).
2. **Apply the schema:** Supabase dashboard → SQL Editor → paste and run each file in
   `supabase/migrations/` in filename order (skip any you've already run).
3. **Auth settings:** Authentication → Providers → Email. For quick personal use, you can turn off
   "Confirm email" so accounts work immediately; otherwise confirm via the emailed link.
4. **Env vars:** copy `.env.example` to `.env.local` and fill in the project URL and anon key
   (Project Settings → API). Never commit `.env.local` or use the `service_role` key in this app.
5. Run it:
   ```bash
   npm install
   npm run dev      # http://localhost:3000
   ```
6. Sign up, **create a household**, then have your spouse sign up and **join** with the invite code
   shown on the Home screen.

## Invite-only access
New accounts can only be created by emails on the `allowed_emails` table (enforced in the database,
so it can't be bypassed by calling the sign-up API directly). Existing accounts are unaffected.

- **Invite someone:** Supabase → Table Editor → `allowed_emails` → Insert row (email in lower-case),
  or in the SQL Editor:
  `insert into public.allowed_emails (email, note) values ('friend@example.com', 'Sam');`
- Add your own and your spouse's emails too (they are needed to create/join a household).
- **Password reset email:** Supabase → Authentication → Email Templates → *Reset Password*, change the link to
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`
  so the link also works when opened on a different device. Add `https://YOUR-DOMAIN/**` under
  Authentication → URL Configuration → Redirect URLs.
- Consider turning **Confirm email** back on (Authentication → Providers → Email) once sign-up emails are
  set up with a custom SMTP provider; otherwise someone could register an invited address before its owner does.

## Nutrition

Recipe pages can estimate calories and macros from USDA FoodData Central (public-domain data).

1. Get a free key at https://api.data.gov/signup.
2. Add it as `USDA_API_KEY` in Vercel (Settings → Environment Variables; not `NEXT_PUBLIC_`), then redeploy.
3. Run `supabase/migrations/20261208000700_nutrition.sql` in the Supabase SQL editor.

Each ingredient is matched to a USDA food and its amount converted to grams using USDA portion sizes.
Matches and grams can be corrected per ingredient on the recipe page.

## Kroger cart

"Send to Kroger" on the grocery list matches items to products at the shopper's chosen Kroger-family store
and adds them to their Kroger cart (pickup or delivery). Each person links their own Kroger account.

1. Create an app at https://developer.kroger.com (Production environment) with the scopes
   `cart.basic:write` and `product.compact`, and the redirect URI `https://groceries.cooking/api/kroger/callback`.
2. Add `KROGER_CLIENT_ID` and `KROGER_CLIENT_SECRET` (secret) in Vercel, then redeploy.
3. Run `supabase/migrations/20261208000800_kroger.sql` in the Supabase SQL editor.

## Sharing recipes

"Share recipe" creates a link (`/r/<token>`). Signed-in people who open it get their own copy of the recipe.
Signed-out visitors see a preview and can start a 14-day trial; a share link works as an invitation
(their email is added to `allowed_emails` with a "via recipe share" note). New households get
`trial_ends_at` = 14 days; it is shown on Home but not enforced until billing exists.
Run `supabase/migrations/20261208000900_recipe_shares.sql` before deploying.

## Deploying
Deploy to Vercel (or similar): import the GitHub repo and set the same two env vars
(`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`). In Supabase → Authentication →
URL Configuration, add the deployed URL as the Site URL.

## Security model
All data tables carry a `household_id`, and row-level security allows access only to members of
that household. Joining/creating a household goes through the `create_household` / `join_household`
database functions.

## Roadmap
- Pantry inventory UI, and subtracting pantry stock from generated grocery lists
- Edit recipes; scale by servings; import from URL
- Grocery categories / store aisles
