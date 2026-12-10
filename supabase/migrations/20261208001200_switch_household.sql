-- Move the signed-in person to another household by its invite code (e.g. after creating
-- one by accident). If nobody is left in the household they leave, it is deleted, along with
-- its recipes, plan and lists (every household table cascades).
create or replace function public.switch_household(code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  target uuid;
  old uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not public.is_email_allowed(auth.jwt() ->> 'email') then
    raise exception 'not on the invite list';
  end if;
  select id into target from public.households where invite_code = lower(trim(code));
  if target is null then raise exception 'invalid invite code'; end if;

  old := public.current_household_id();
  if old = target then return target; end if;

  delete from public.household_members where user_id = auth.uid();
  insert into public.household_members (household_id, user_id) values (target, auth.uid());

  if old is not null and not exists (select 1 from public.household_members where household_id = old) then
    delete from public.households where id = old;
  end if;
  return target;
end;
$$;
revoke all on function public.switch_household(text) from public, anon;
grant execute on function public.switch_household(text) to authenticated;
