-- DZAIR V MODS: repair mod file downloads
-- Run this once in Supabase Dashboard > SQL Editor.
-- The mods bucket is public for visitors to download published files.
insert into storage.buckets (id, name, public, file_size_limit)
values ('mods', 'mods', true, 52428800)
on conflict (id) do update
set public = true,
    file_size_limit = 52428800;

-- Visitors can download files from the public mods bucket.
drop policy if exists "Public can download published mods" on storage.objects;
create policy "Public can download published mods"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'mods');

-- Only verified site admins can upload files.
drop policy if exists "Admins can upload mods" on storage.objects;
create policy "Admins can upload mods"
on storage.objects for insert
to authenticated
with check (bucket_id = 'mods' and public.is_site_admin());

-- Only verified site admins can replace or remove files.
drop policy if exists "Admins can update mods" on storage.objects;
create policy "Admins can update mods"
on storage.objects for update
to authenticated
using (bucket_id = 'mods' and public.is_site_admin())
with check (bucket_id = 'mods' and public.is_site_admin());

drop policy if exists "Admins can delete mods" on storage.objects;
create policy "Admins can delete mods"
on storage.objects for delete
to authenticated
using (bucket_id = 'mods' and public.is_site_admin());
