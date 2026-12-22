// Recreates the parts of a Supabase database the migrations rely on, then runs them.
import { readFile, readdir } from "node:fs/promises";

const SUPABASE = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema storage; create schema extensions;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null, password text, created_at timestamptz default now());
  create table auth.sessions (token text primary key, user_id uuid references auth.users on delete cascade);
  create table auth.links (token text primary key, user_id uuid references auth.users on delete cascade, type text);
  create function auth.uid() returns uuid language sql stable as
    $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  grant usage on schema public, auth to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

export async function migrate(db) {
  await db.exec(SUPABASE);
  const dir = new URL("../supabase/migrations/", import.meta.url);
  for (const file of (await readdir(dir)).sort()) await db.exec(await readFile(new URL(file, dir), "utf8"));
}
