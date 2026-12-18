-- "Share feedback" in Home → Account. Messages are written only through submit_feedback() and read
-- only by the server's service role (the owner's /analytics/feedback page).

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete set null,
  email text,
  household_id uuid references public.households(id) on delete set null,
  kind text not null default 'other' check (kind in ('idea', 'problem', 'other')),
  message text not null check (char_length(message) between 1 and 4000),
  done boolean not null default false
);
create index if not exists feedback_created_at on public.feedback (created_at desc);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant select, update, delete on public.feedback to service_role;

-- Saves a message from the signed-in person, with their email so it can be answered.
-- At most 10 an hour per person, to keep a stuck button or a script from flooding it.
create or replace function public.submit_feedback(p_kind text, p_message text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  clean text := left(btrim(coalesce(p_message, '')), 4000);
  new_id uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if clean = '' then raise exception 'empty feedback'; end if;
  if (select count(*) from public.feedback
       where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'feedback_rate_limit';
  end if;
  insert into public.feedback (user_id, email, household_id, kind, message)
  values (auth.uid(),
          (select email from auth.users where id = auth.uid()),
          public.current_household_id(),
          case when p_kind in ('idea', 'problem') then p_kind else 'other' end,
          clean)
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.submit_feedback(text, text) from public, anon;
grant execute on function public.submit_feedback(text, text) to authenticated;
