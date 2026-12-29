import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { getDb } from './db.ts';
import { UserError } from './validate.ts';

export interface Admin { id: number; name: string; email: string }
export const COOKIE = 'shop_session';
export const SESSION_DAYS = 14;
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const derive = (password: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(password.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? no(e) : ok(k))));
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export function checkPassword(value: unknown): string {
  if (typeof value !== 'string' || value.length < 12) throw new UserError('Use a password of at least 12 characters.');
  if (value.length > 200) throw new UserError('Use a shorter password.');
  return value;
}
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`;
}
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(':');
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'hex')), Buffer.from(key, 'hex'));
}
export function sameSecret(a: string, b: string): boolean {
  return timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
}

const DUMMY = hashPassword('not a real password');
export async function login(email: string, password: string): Promise<Admin> {
  const [row] = await (await getDb()).query('select * from shop.admins where email = $1', [email]);
  // Unknown emails take as long as known ones, so the reply time gives nothing away.
  const ok = await verifyPassword(password, row?.password ?? (await DUMMY));
  if (!row || !ok) throw new UserError('That email or password is not right.', 401);
  return { id: row.id, name: row.name, email: row.email };
}

export async function startSession(adminId: number): Promise<string> {
  const db = await getDb(), token = randomBytes(32).toString('base64url');
  await db.query('delete from shop.sessions where expires_at < now()');
  await db.query(`insert into shop.sessions (token, admin_id, expires_at) values ($1, $2, now() + interval '${SESSION_DAYS} days')`, [sha(token), adminId]);
  return token;
}
export async function endSession(token: string): Promise<void> {
  await (await getDb()).query('delete from shop.sessions where token = $1', [sha(token)]);
}
export async function adminFor(token: string | undefined): Promise<Admin | null> {
  if (!token) return null;
  const [r] = await (await getDb()).query('select a.id, a.name, a.email from shop.sessions s join shop.admins a on a.id = s.admin_id where s.token = $1 and s.expires_at > now()', [sha(token)]);
  return r ? { id: r.id, name: r.name, email: r.email } : null;
}

/** Counts attempts. The visitor's address is stored only as a keyed hash that changes daily. */
export async function limit(action: string, who: string, max: number, minutes: number): Promise<void> {
  const db = await getDb();
  const [{ value: secret }] = await db.query("select value from shop.meta where key = 'secret'");
  const key = createHmac('sha256', secret).update(`${action}|${who}|${new Date().toISOString().slice(0, 10)}`).digest('hex');
  await db.query('delete from shop.limits where resets_at < now()');
  const [r] = await db.query(`insert into shop.limits (key, hits, resets_at) values ($1, 1, now() + make_interval(mins => $2::int))
    on conflict (key) do update set hits = shop.limits.hits + 1 returning hits`, [key, minutes]);
  if (r.hits > max) throw new UserError('Too many tries. Wait a while, then try again.', 429);
}
