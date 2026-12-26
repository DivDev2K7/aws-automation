// A small local stand-in for Supabase, for tests and `npm run demo`. It runs the real supabase/schema.sql on a real
// Postgres (PGlite), so constraints and security rules behave as they will online. Logins accept any password.
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

export const ADMIN = '00000000-0000-4000-8000-000000000001'
export const STUDENT = '00000000-0000-4000-8000-000000000002'
const SCHEMA = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8')
const TABLES = ['admins', 'site_settings', 'questions', 'quizzes']
const name = (text) => {
  if (!/^[a-z_]+$/.test(text)) throw new Error('Unexpected name: ' + text)
  return `"${text}"`
}

export async function createFakeSupabase(dataDir, copyOf) {
  const db = new PGlite({ dataDir, loadDataDir: copyOf })
  await db.exec(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then
        create role anon; create role authenticated;
      end if;
    end $$;
    create schema if not exists auth;
    create table if not exists auth.users (id uuid primary key, email text);
    create or replace function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    insert into auth.users values ('${ADMIN}', 'admin@example.com'), ('${STUDENT}', 'student@example.com')
      on conflict do nothing;`)
  await db.exec(SCHEMA)
  await db.exec(`insert into public.admins (user_id, name) values ('${ADMIN}', 'Demo admin') on conflict do nothing`)

  // Runs one statement as a visitor (no user) or a logged-in user, the way Supabase does.
  const as = (user, sql, params = []) =>
    db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? ''])
      await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
      return (await tx.query(sql, params)).rows
    })

  async function rest(user, method, table, query, body) {
    if (!TABLES.includes(table)) return { status: 404, body: { code: 'PGRST205', message: 'Could not find the table' } }
    const target = `public.${name(table)}`
    const params = []
    const where = []
    for (const [key, value] of query) {
      if (['select', 'order', 'limit', 'offset', 'columns'].includes(key)) continue
      if (!value.startsWith('eq.')) throw new Error(`Filter not supported: ${key}=${value}`)
      params.push(value.slice(3))
      where.push(`t.${name(key)} = $${params.length}`)
    }
    const filter = where.length ? ` where ${where.join(' and ')}` : ''
    const columns = (query.get('select') ?? '*').split(',').map((c) => (c === '*' ? '*' : name(c))).join(', ')
    let sql
    if (method === 'GET') {
      const order = query.get('order')?.split(',').map((o) => o.split('.')).map(([c, d]) => `${name(c)} ${d === 'desc' ? 'desc' : 'asc'}`)
      sql = `select ${columns} from ${target} t${filter}${order ? ' order by ' + order.join(', ') : ''}`
      // Supabase never returns more than 1000 rows at once
      sql += ` limit ${Math.min(1000, Number(query.get('limit') ?? 1000))} offset ${Number(query.get('offset') ?? 0)}`
      sql = `select coalesce(json_agg(r), '[]')::text as out from (${sql}) r`
    } else {
      const rows = body ? [body].flat() : []
      const keys = [...new Set(rows.flatMap(Object.keys))].map(name)
      if (method === 'POST') {
        params.push(JSON.stringify(rows))
        sql = `insert into ${target} (${keys}) select ${keys} from json_populate_recordset(null::${target}, $${params.length}::json) returning *`
      } else if (method === 'PATCH') {
        params.push(JSON.stringify(body))
        sql = `update ${target} t set ${keys.map((k) => `${k} = r.${k}`)} from json_populate_record(null::${target}, $${params.length}::json) r${filter} returning t.*`
      } else if (method === 'DELETE') {
        sql = `delete from ${target} t${filter} returning t.*`
      } else throw new Error('Method not supported: ' + method)
      sql = `with changed as (${sql}) select coalesce(json_agg(r), '[]')::text as out from (select ${columns} from changed) r`
    }
    try {
      const [{ out }] = await as(user, sql, params)
      return { status: method === 'POST' ? 201 : 200, body: JSON.parse(out) }
    } catch (e) {
      const status = e.code === '42501' ? (user ? 403 : 401) : e.code === '23505' ? 409 : 400
      return { status, body: { code: e.code, message: e.message, details: null, hint: null } }
    }
  }

  // Answers one request made by supabase-js.
  async function handle({ method, url, headers, body }) {
    const { pathname, searchParams } = new URL(url, 'http://localhost')
    const token = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1]
    const user = [ADMIN, STUDENT].includes(token) ? token : null
    const profile = (id) => ({ id, aud: 'authenticated', role: 'authenticated', email: id === ADMIN ? 'admin@example.com' : 'student@example.com' })
    const data = body ? JSON.parse(body) : undefined
    if (pathname === '/auth/v1/token') {
      const id = data.email === 'student@example.com' || data.refresh_token === STUDENT ? STUDENT : ADMIN
      return { status: 200, body: { access_token: id, refresh_token: id, token_type: 'bearer', expires_in: 360000, user: profile(id) } }
    }
    if (pathname === '/auth/v1/user') return user ? { status: 200, body: profile(user) } : { status: 401, body: {} }
    if (pathname.startsWith('/auth/v1/')) return { status: 200, body: {} }
    return rest(user, method, pathname.replace('/rest/v1/', ''), searchParams, data)
  }

  return { db, as, handle, copy: () => db.dumpDataDir('none'), close: () => db.close(), schema: SCHEMA }
}
