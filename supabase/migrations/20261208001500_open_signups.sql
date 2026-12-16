-- Open sign-ups: anyone can create an account now that paid plans exist.
-- The invite list (public.allowed_emails) is left in place but no longer checked.
-- To go back to invite-only, re-run the trigger and function from 20261208000500_invite_only.sql.

drop trigger if exists enforce_email_allowlist on auth.users;

-- create_household, join_household and switch_household also check this; let everyone through.
create or replace function public.is_email_allowed(check_email text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select check_email is not null;
$$;
revoke all on function public.is_email_allowed(text) from public, anon, authenticated;
