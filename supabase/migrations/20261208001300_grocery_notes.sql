-- Grocery list items: a free-text note ("get the low-sodium one") and the recipes the item
-- was added for, shown in small text under each line.
alter table public.grocery_items add column if not exists note text;
alter table public.grocery_items add column if not exists recipes text[] not null default '{}';
