-- Phase 1 schema for AWS SBG Studio (idempotent: safe to run multiple times)

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  id boolean primary key default true check (id),
  background_color text not null default '#0b0c0e' check (background_color ~ '^#[0-9a-f]{6}$'),
  updated_at timestamptz not null default now()
);

create or replace function public.set_site_settings_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_site_settings_updated_at on public.site_settings;
create trigger set_site_settings_updated_at
  before update on public.site_settings
  for each row
  execute function public.set_site_settings_updated_at();

insert into public.site_settings (id)
values (true)
on conflict (id) do nothing;

alter table public.admins enable row level security;
alter table public.site_settings enable row level security;

revoke all on table public.admins from anon, authenticated;
revoke all on table public.site_settings from anon, authenticated;

grant select on table public.admins to authenticated;
grant select on table public.site_settings to anon, authenticated;
grant update (background_color) on table public.site_settings to authenticated;

drop policy if exists "Admins can read own row" on public.admins;
create policy "Admins can read own row"
  on public.admins
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings"
  on public.site_settings
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can update site settings" on public.site_settings;
create policy "Admins can update site settings"
  on public.site_settings
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.admins
      where user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.admins
      where user_id = auth.uid()
    )
  );
