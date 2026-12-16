-- Paid plans (Stripe). The household is the billing unit: one subscription covers everyone in it.
-- These columns are written only by the server with the service-role key (Stripe checkout and
-- webhook); signed-in users can read them (households are select-only for the API roles).

alter table public.households
  add column if not exists stripe_customer_id text unique,
  add column if not exists subscription_id text,
  add column if not exists subscription_status text,   -- Stripe's status: trialing, active, past_due, canceled, ...
  add column if not exists subscription_plan text check (subscription_plan in ('monthly', 'yearly')),
  add column if not exists current_period_end timestamptz,
  add column if not exists cancel_at_period_end boolean not null default false;

-- The server-only client (service_role) updates these. Supabase grants service_role full table
-- access by default; this makes it explicit.
grant select, update on public.households to service_role;
