-- Schema for AWS SBG Studio (idempotent: safe to run multiple times)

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


-- Question bank and quizzes. Only admins can read or change them: they contain the correct answers.

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;

-- Two to six non-empty options, and an answer that points at one of them (0 is the first).
create or replace function public.valid_options(options jsonb, answer integer)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if jsonb_typeof(options) is distinct from 'array' or answer is null then
    return false;
  end if;
  return jsonb_array_length(options) between 2 and 6
    and answer between 0 and jsonb_array_length(options) - 1
    and not exists (
      select 1 from jsonb_array_elements(options) o
      where jsonb_typeof(o) <> 'string' or btrim(o #>> '{}') = ''
    );
end;
$$;

-- A quiz holds its own copy of each question, so later changes to the bank never change a quiz.
create or replace function public.valid_quiz_questions(questions jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  q jsonb;
begin
  if jsonb_typeof(questions) is distinct from 'array' or jsonb_array_length(questions) = 0 then
    return false;
  end if;
  for q in select * from jsonb_array_elements(questions) loop
    if jsonb_typeof(q -> 'answer') is distinct from 'number'
      or jsonb_typeof(q -> 'marks') is distinct from 'number'
      or btrim(coalesce(q ->> 'text', '')) = ''
      or (q ->> 'marks')::numeric <= 0
      or (q ->> 'answer')::numeric % 1 <> 0
      or not public.valid_options(q -> 'options', (q ->> 'answer')::numeric::integer)
    then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  topic text not null check (char_length(btrim(topic)) between 1 and 60),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  text text not null check (char_length(btrim(text)) between 1 and 500),
  options jsonb not null,
  answer integer not null,
  marks integer not null check (marks between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint questions_options_valid check (public.valid_options(options, answer))
);

-- The same wording cannot be added twice, whatever its capitals or spacing.
create unique index if not exists questions_text_unique
  on public.questions (lower(regexp_replace(btrim(text), '\s+', ' ', 'g')));

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  type text not null check (type in ('proctored', 'unproctored')),
  minutes integer not null check (minutes between 1 and 180),
  rules jsonb not null default '{}',
  questions jsonb not null check (public.valid_quiz_questions(questions)),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.lock_published_quiz()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'published' then
    raise exception 'A published quiz cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists lock_published_quiz on public.quizzes;
create trigger lock_published_quiz
  before update on public.quizzes
  for each row
  execute function public.lock_published_quiz();

drop trigger if exists touch_updated_at on public.quizzes;
create trigger touch_updated_at
  before update on public.quizzes
  for each row
  execute function public.touch_updated_at();

drop trigger if exists touch_updated_at on public.questions;
create trigger touch_updated_at
  before update on public.questions
  for each row
  execute function public.touch_updated_at();

alter table public.questions enable row level security;
alter table public.quizzes enable row level security;

revoke all on table public.questions from anon, authenticated;
revoke all on table public.quizzes from anon, authenticated;

grant select, insert, update, delete on table public.questions to authenticated;
grant select, insert, update, delete on table public.quizzes to authenticated;

drop policy if exists "Admins manage questions" on public.questions;
create policy "Admins manage questions"
  on public.questions
  for all
  to authenticated
  using (exists (select 1 from public.admins where user_id = auth.uid()))
  with check (exists (select 1 from public.admins where user_id = auth.uid()));

drop policy if exists "Admins manage quizzes" on public.quizzes;
create policy "Admins manage quizzes"
  on public.quizzes
  for all
  to authenticated
  using (exists (select 1 from public.admins where user_id = auth.uid()))
  with check (exists (select 1 from public.admins where user_id = auth.uid()));
