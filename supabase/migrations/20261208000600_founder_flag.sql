-- Marks a household as a "founder": free forever once paid plans exist.
-- Households are the billing unit, so one flag covers everyone in the household.
-- Only the project owner can change it (the API roles have read-only access to households).

alter table public.households
  add column is_founder boolean not null default false;

-- Flag your own household. Run once in the SQL editor, with your real email:
--
--   update public.households
--   set is_founder = true
--   where id in (
--     select m.household_id
--     from public.household_members m
--     join auth.users u on u.id = m.user_id
--     where lower(u.email) in ('you@example.com', 'spouse@example.com')
--   );
