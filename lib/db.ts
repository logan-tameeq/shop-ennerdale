import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { SCHEMA } from './schema.ts';
import { seed } from './seed.ts';

export type Row = Record<string, any>;
export type Query = (sql: string, params?: unknown[]) => Promise<Row[]>;
export interface Db { query: Query; tx<T>(fn: (q: Query) => Promise<T>): Promise<T> }

async function hosted(url: string): Promise<Db> {
  const { default: postgres } = await import('postgres');
  // prepare: false keeps this working behind connection poolers.
  const sql = postgres(url, { max: 5, prepare: false, idle_timeout: 20, connect_timeout: 10, onnotice: () => {} });
  const on = (s: { unsafe: typeof sql.unsafe }): Query => async (text, params = []) => [...(await s.unsafe(text, params as never[]))];
  return { query: on(sql), tx: <T,>(fn: (q: Query) => Promise<T>) => sql.begin((t) => fn(on(t as never))) as unknown as Promise<T> };
}

async function embedded(): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.DATA_DIR ?? '.data/pg';
  mkdirSync(dir, { recursive: true });
  const pg = await PGlite.create(dir);
  return {
    query: async (text, params = []) => (await pg.query<Row>(text, params as never[])).rows,
    tx: <T,>(fn: (q: Query) => Promise<T>) => pg.transaction((t) => fn(async (text, params = []) => (await t.query<Row>(text, params as never[])).rows)) as Promise<T>,
  };
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url && process.env.VERCEL) throw new Error('DATABASE_URL is not set. The built-in database does not keep data on this host.');
  const db = url ? await hosted(url) : await embedded();
  await db.tx(async (q) => {
    // One starting server at a time may create the tables and add the first listings.
    await q('select pg_advisory_xact_lock(7241177)');
    for (const statement of SCHEMA) await q(statement);
    const [done] = await q("select value from shop.meta where key = 'secret'");
    if (!done) {
      await q("insert into shop.meta (key, value) values ('secret', $1)", [randomBytes(32).toString('hex')]);
      await seed(q);
    }
  });
  return db;
}

const store = globalThis as unknown as { __shopDb?: Promise<Db> };
export function getDb(): Promise<Db> {
  store.__shopDb ??= open().catch((e) => { store.__shopDb = undefined; throw e; });
  return store.__shopDb;
}
