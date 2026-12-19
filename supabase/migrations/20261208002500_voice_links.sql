-- Alexa (and later other voice assistants): account linking with OAuth.
-- People link in the Alexa app by signing in here and tapping Allow. We keep only SHA-256 hashes of
-- the codes and tokens, so a database leak can't be used to add to anyone's list.

-- One-time codes from the "Allow" screen, swapped by Amazon for tokens within 5 minutes.
create table if not exists public.oauth_codes (
  code_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  client text not null,
  redirect_uri text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '5 minutes'
);
alter table public.oauth_codes enable row level security;
revoke all on public.oauth_codes from anon, authenticated;
grant select, insert, delete on public.oauth_codes to service_role;

-- A linked assistant. Tokens act for the person; their household is looked up on each request,
-- so switching households moves Alexa along with them.
create table if not exists public.voice_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client text not null default 'alexa',
  access_hash text not null unique,
  refresh_hash text not null unique,
  access_expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index if not exists voice_links_user on public.voice_links (user_id);
alter table public.voice_links enable row level security;
revoke all on public.voice_links from anon, authenticated;
grant select, insert, update, delete on public.voice_links to service_role;
-- People can see and remove their own links (Home → Account → Voice assistants).
grant select (id, client, created_at, last_used_at), delete on public.voice_links to authenticated;
create policy "see own voice links" on public.voice_links for select to authenticated using (user_id = auth.uid());
create policy "remove own voice links" on public.voice_links for delete to authenticated using (user_id = auth.uid());

-- The grocery "frequent items" counter, for a given household (the server calls it for Alexa,
-- which has no signed-in session). Same rules as record_grocery_add().
create or replace function public.record_grocery_add_for(hid uuid, item_name text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.grocery_history (household_id, name)
  select hid, n from (select lower(regexp_replace(trim(item_name), '\s+', ' ', 'g')) as n) x
  where n <> '' and hid is not null
  on conflict (household_id, name)
  do update set times_added = public.grocery_history.times_added + 1,
                last_added_at = now();
$$;
revoke all on function public.record_grocery_add_for(uuid, text) from public, anon, authenticated;
grant execute on function public.record_grocery_add_for(uuid, text) to service_role;

-- The server (service role) reads memberships and writes list items for Alexa. Supabase normally
-- grants these already; stated here so it doesn't depend on that.
grant select on public.household_members, public.households to service_role;
grant select, insert, update on public.grocery_items to service_role;
