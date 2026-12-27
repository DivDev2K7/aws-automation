-- Tables that belong to AWS SBG Studio (idempotent: safe to run again). Members are not here: they stay in the
-- club's own `users` table. Only server/api.mjs talks to this database, and it checks who is asking.

-- Members who may use the blog screens. Admins are not listed; the club's `users` table decides those.
create table if not exists public.studio_editors (
  email text primary key check (email = lower(btrim(email)) and email like '%_@_%'),
  added_by text not null,
  added_at timestamptz not null default now()
);

-- Question bank and quizzes. They contain the correct answers, so only admins may read them.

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

-- Blogs for the SBG Journal. `draft` is what people are working on; `live` is the copy the website shows, so saving a
-- draft never changes the website. A row with the slug of a story built into the website replaces it while live.
create table if not exists public.blogs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  draft jsonb not null check (jsonb_typeof(draft) = 'object'),
  live jsonb check (jsonb_typeof(live) = 'object'),
  published_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text not null,
  check (live is null or published_on is not null)
);

create or replace trigger touch_updated_at
  before update on public.blogs
  for each row
  execute function public.touch_updated_at();

-- Pictures uploaded for blogs, already shrunk by the browser: a full size and a small one.
create table if not exists public.blog_media (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('image/webp', 'image/jpeg')),
  data bytea not null check (octet_length(data) between 1 and 2000000),
  small bytea not null check (octet_length(small) between 1 and 600000),
  width integer not null check (width between 1 and 4000),
  height integer not null check (height between 1 and 4000),
  added_by text not null,
  created_at timestamptz not null default now()
);

-- Photos for the 3D gallery wall. `spot` is the built-in photo this one replaces (0 is the first); empty means a new tile.
create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  spot smallint unique check (spot >= 0),
  type text not null check (type in ('image/webp', 'image/jpeg')),
  data bytea not null check (octet_length(data) between 1 and 2000000),
  small bytea not null check (octet_length(small) between 1 and 600000),
  added_by text not null,
  created_at timestamptz not null default now()
);

-- What a tile was made from in the tile editor (text, drawing, positions) and its uncropped photo, so it can be edited again.
alter table public.gallery_photos add column if not exists design jsonb check (jsonb_typeof(design) = 'object');
alter table public.gallery_photos add column if not exists source bytea check (octet_length(source) between 1 and 2000000);

-- The Events book, as one ordered list. No row means the website shows its built-in events. Posters are in blog_media.
create table if not exists public.events_book (
  id smallint primary key default 1 check (id = 1),
  events jsonb not null check (jsonb_typeof(events) = 'array'),
  updated_at timestamptz not null default now(),
  updated_by text not null
);

create or replace trigger touch_updated_at
  before update on public.events_book
  for each row
  execute function public.touch_updated_at();

-- Aggregated website traffic totals (no personal data, IPs, or visitor IDs).
create table if not exists public.site_traffic (
  day date not null,
  hour smallint not null check (hour between 0 and 23),
  page text not null check (page ~ '^(home|team|gallery|journal|journal/[a-z0-9-]{1,80})$'),
  source text not null check (source in ('direct', 'google', 'instagram', 'linkedin', 'github', 'whatsapp', 'other')),
  device text not null check (device in ('phone', 'desktop')),
  visits integer not null default 0 check (visits >= 0),
  views integer not null default 0 check (views >= 0),
  primary key (day, hour, page, source, device)
);
