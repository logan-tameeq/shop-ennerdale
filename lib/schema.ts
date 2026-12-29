/** Every statement can run again safely. Tables live in their own schema with
 *  row level security on, so hosted Postgres services do not expose them
 *  through a public API. The site connects as the owner. */
const TABLES = ['meta', 'shops', 'files', 'submissions', 'admins', 'sessions', 'events', 'audit', 'limits'];
export const SCHEMA = [
  'create schema if not exists shop',
  'create table if not exists shop.meta (key text primary key, value text not null)',
  `create table if not exists shop.shops (
    id serial primary key, slug text not null unique, name text not null, category text not null, area text not null,
    address text not null, phone text not null default '', lat double precision not null, lon double precision not null,
    hours text, logo text not null default '', menu_photo text not null default '', menu text not null default '[]',
    confirmed boolean not null default false, hidden boolean not null default false, updated_at timestamptz not null default now())`,
  `create table if not exists shop.files (
    id uuid primary key, type text not null, data text not null, live boolean not null default false, created_at timestamptz not null default now())`,
  `create table if not exists shop.submissions (
    id serial primary key, kind text not null, shop_id integer references shop.shops(id) on delete cascade, contact text not null default '',
    payload text not null, status text not null default 'waiting', created_at timestamptz not null default now(), closed_at timestamptz)`,
  `create table if not exists shop.admins (
    id serial primary key, email text not null unique, name text not null, password text not null, created_at timestamptz not null default now())`,
  `create table if not exists shop.sessions (
    token text primary key, admin_id integer not null references shop.admins(id) on delete cascade, expires_at timestamptz not null)`,
  `create table if not exists shop.events (
    id bigserial primary key, type text not null, shop_id integer references shop.shops(id) on delete cascade, term text, day date not null)`,
  'create index if not exists events_day on shop.events (day, type)',
  `create table if not exists shop.audit (
    id bigserial primary key, who text not null, what text not null, created_at timestamptz not null default now())`,
  `create table if not exists shop.limits (key text primary key, hits integer not null, resets_at timestamptz not null)`,
  ...TABLES.map((t) => `alter table shop.${t} enable row level security`),
];
