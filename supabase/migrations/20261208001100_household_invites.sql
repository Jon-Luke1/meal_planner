-- Invite links (groceries.cooking/join/<invite code>) for joining a household.

-- The household's name for an invite code, so the link can say who invited you. Null if the code is wrong.
create or replace function public.get_household_invite(code text)
returns text
language sql stable security definer set search_path = public
as $$
  select name from public.households where invite_code = lower(trim(code));
$$;
revoke all on function public.get_household_invite(text) from public;
grant execute on function public.get_household_invite(text) to anon, authenticated;

-- Invite links work as invitations: someone holding a valid household invite code may add
-- their own email to the invite list, then sign up (and join with the same code).
create or replace function public.allow_email_via_invite(code text, new_email text)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare clean text := lower(trim(new_email));
begin
  if not exists (select 1 from public.households where invite_code = lower(trim(code))) then
    return false;
  end if;
  if clean is null or clean !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return false;
  end if;
  insert into public.allowed_emails (email, note)
  values (clean, 'via household invite ' || lower(trim(code)))
  on conflict (email) do nothing;
  return true;
end;
$$;
revoke all on function public.allow_email_via_invite(text, text) from public;
grant execute on function public.allow_email_via_invite(text, text) to anon, authenticated;
