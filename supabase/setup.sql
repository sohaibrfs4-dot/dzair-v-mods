-- DZAIR V MODS: Supabase setup
-- Run in Supabase Dashboard > SQL Editor.
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin'))
);
create or replace function public.is_site_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.user_roles where user_id=auth.uid() and role='admin'); $$;
revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to anon, authenticated;
create table if not exists public.site_data (
  id integer primary key check (id=1),
  payload jsonb not null default '{"site":{"title":"DZAIR V MODS","tagline":"مجتمع جزائري لمودات GTA V: مودات، شروحات ودعم","discord":"https://discord.gg/emCCXNBZD","youtube":"https://www.youtube.com/@SOHAIBRSA","banner":""},"mods":[],"pages":[]}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.user_roles enable row level security;
alter table public.site_data enable row level security;
drop policy if exists "Users can read their own role" on public.user_roles;
create policy "Users can read their own role" on public.user_roles for select to authenticated using(user_id=auth.uid());
drop policy if exists "Anyone can read site data" on public.site_data;
create policy "Anyone can read site data" on public.site_data for select to anon,authenticated using(true);
drop policy if exists "Admins can insert site data" on public.site_data;
create policy "Admins can insert site data" on public.site_data for insert to authenticated with check(public.is_site_admin());
drop policy if exists "Admins can update site data" on public.site_data;
create policy "Admins can update site data" on public.site_data for update to authenticated using(public.is_site_admin()) with check(public.is_site_admin());
insert into public.site_data(id) values(1) on conflict(id) do nothing;
-- After creating your account in Authentication > Users, replace the email below and run:
-- insert into public.user_roles(user_id,role)
-- select id,'admin' from auth.users where email='YOUR_ADMIN_EMAIL'
-- on conflict(user_id) do update set role=excluded.role;
