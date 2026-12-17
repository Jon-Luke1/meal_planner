-- How a household found the app (ad campaign or referring site), saved once when it's created,
-- so ad spend can be compared with sign-ups and subscriptions.
-- Example value: {"source":"google","medium":"cpc","campaign":"meal-planner","landing":"/welcome","at":"2026-12-17T..."}

alter table public.households add column if not exists signup_source jsonb;

-- Saves the source on the caller's household, only if none is saved yet and the household is
-- brand new. Only known keys are kept, each value cut to 100 characters.
create or replace function public.set_signup_source(src jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean jsonb;
begin
  if src is null or jsonb_typeof(src) <> 'object' then
    return;
  end if;
  select jsonb_object_agg(key, left(value #>> '{}', 100))
    into clean
    from jsonb_each(src)
   where key in ('source', 'medium', 'campaign', 'term', 'content', 'gclid', 'ref', 'landing', 'at')
     and jsonb_typeof(value) in ('string', 'boolean', 'number');
  if clean is null then
    return;
  end if;
  update public.households
     set signup_source = clean
   where id = public.current_household_id()
     and signup_source is null
     and created_at > now() - interval '1 day';
end;
$$;

revoke all on function public.set_signup_source(jsonb) from public, anon;
grant execute on function public.set_signup_source(jsonb) to authenticated;
