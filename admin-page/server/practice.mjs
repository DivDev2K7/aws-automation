// A practice database for tests and `npm run demo`: a real Postgres (PGlite) with our schema and a made-up copy of the
// club's `users` table. Nothing here touches the real databases.
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

export const SCHEMA = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')
export const PRACTICE_LOGINS = { admin: 'admin@example.com', editorial: 'editor@example.com', member: 'member@example.com' }

const USERS = `
  create table if not exists public.users (
    id serial primary key, first_name varchar(100) not null, last_name varchar(100) default '',
    email varchar(255) unique not null, phone varchar(50), password_hash varchar(255),
    role varchar(20) not null default 'member' check (role in ('admin', 'member')), reg_no varchar(64), domain varchar(100),
    is_active boolean not null default true, deleted_at timestamptz, google_id varchar(255), created_at timestamptz default now()
  );
  insert into public.users (first_name, last_name, email, role, reg_no, domain, is_active, password_hash) values
    ('Demo', 'Admin', 'Admin@example.com', 'admin', '26BCE0001', 'Web', true, 'never-send-this'),
    ('Demo', 'Editor', 'editor@example.com', 'member', '26BCE0002', 'Editorial', true, null),
    ('Demo', 'Member', 'member@example.com', 'member', null, 'Design', true, null),
    ('Former', 'Admin', 'former@example.com', 'admin', '25BCE0004', 'Web', false, null)
  on conflict do nothing;`

export async function createPracticeDb(dataDir, copyOf) {
  const db = new PGlite({ dataDir, loadDataDir: copyOf })
  await db.exec(USERS)
  await db.exec(SCHEMA)
  if (!copyOf) await db.query(`insert into studio_editors (email, added_by) values ('editor@example.com', 'practice') on conflict do nothing`)
  return db
}
