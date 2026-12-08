-- Invite-only access: only emails on public.allowed_emails can create an account.
-- Existing accounts are unaffected. Manage the list in the Supabase Table Editor
-- (or SQL editor); the app/API cannot read or change it.

create table public.allowed_emails (
  email text primary key check (email = lower(trim(email))),
  note text,
  added_at timestamptz not null default now()
);

alter table public.allowed_emails enable row level security;   -- no policies: API users see nothing
revoke all on public.allowed_emails from anon, authenticated;

-- Internal helper. Not callable through the API (so nobody can probe which emails are allowed).
create function public.is_email_allowed(check_email text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.allowed_emails where email = lower(trim(check_email))
  );
$$;
revoke all on function public.is_email_allowed(text) from public, anon, authenticated;

-- Blocks sign-ups for emails that are not on the list, no matter how the sign-up is attempted
-- (the app, a direct API call, the dashboard's "Invite user", ...).
create function public.enforce_email_allowlist()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_email_allowed(new.email) then
    raise exception 'email_not_on_invite_list';
  end if;
  return new;
end;
$$;

create trigger enforce_email_allowlist
  before insert on auth.users
  for each row execute function public.enforce_email_allowlist();

-- Second lock: even if the trigger above were ever removed, an account whose email is
-- not on the list still cannot create or join a household.
create or replace function public.create_household(household_name text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not public.is_email_allowed(auth.jwt() ->> 'email') then
    raise exception 'not on the invite list';
  end if;
  if public.current_household_id() is not null then
    raise exception 'already in a household';
  end if;
  insert into public.households (name) values (household_name) returning id into hid;
  insert into public.household_members (household_id, user_id) values (hid, auth.uid());
  return hid;
end;
$$;

create or replace function public.join_household(code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not public.is_email_allowed(auth.jwt() ->> 'email') then
    raise exception 'not on the invite list';
  end if;
  if public.current_household_id() is not null then
    raise exception 'already in a household';
  end if;
  select id into hid from public.households where invite_code = lower(trim(code));
  if hid is null then raise exception 'invalid invite code'; end if;
  insert into public.household_members (household_id, user_id) values (hid, auth.uid());
  return hid;
end;
$$;

-- To invite someone, add their email (lower-case), e.g.:
--   insert into public.allowed_emails (email, note) values ('friend@example.com', 'Sam');
