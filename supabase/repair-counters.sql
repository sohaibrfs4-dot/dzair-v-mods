-- DZAIR V MODS counters repair
-- Run this once in Supabase SQL Editor after the website code is deployed.

create table if not exists public.site_counters (
  id smallint primary key check (id = 1),
  visits bigint not null default 0 check (visits >= 0),
  downloads bigint not null default 0 check (downloads >= 0)
);

insert into public.site_counters (id, visits, downloads)
values (1, 0, 0)
on conflict (id) do nothing;

alter table public.site_counters enable row level security;

drop policy if exists "Public can read site counters" on public.site_counters;
create policy "Public can read site counters"
on public.site_counters for select
to anon, authenticated
using (true);

revoke insert, update, delete on public.site_counters from anon, authenticated;
grant select on public.site_counters to anon, authenticated;

create or replace function public.increment_site_counter(p_kind text)
returns table (visits bigint, downloads bigint)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind not in ('visits', 'downloads') then
    raise exception 'Invalid counter';
  end if;

  update public.site_counters
  set visits = visits + case when p_kind = 'visits' then 1 else 0 end,
      downloads = downloads + case when p_kind = 'downloads' then 1 else 0 end
  where id = 1;

  return query
  select c.visits, c.downloads
  from public.site_counters c
  where c.id = 1;
end;
$$;

revoke all on function public.increment_site_counter(text) from public;
grant execute on function public.increment_site_counter(text) to anon, authenticated;
