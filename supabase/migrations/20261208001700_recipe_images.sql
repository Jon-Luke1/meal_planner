-- Photos people add to recipes themselves (Supabase Storage).
-- Each household uploads into its own folder: recipe-images/<household id>/<random>.jpg.
-- The bucket is public-read, so recipe pages and share links can show the photo; file names are
-- random, and only members of the household can add or delete files in its folder.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-images', 'recipe-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "household members upload recipe images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = public.current_household_id()::text
  );

create policy "household members see their recipe images"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = public.current_household_id()::text
  );

create policy "household members delete recipe images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = public.current_household_id()::text
  );
