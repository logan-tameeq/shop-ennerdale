import { cookies } from 'next/headers';
import { adminFor, COOKIE, SESSION_DAYS, type Admin } from './auth.ts';
import { UserError } from './validate.ts';

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export const visitor = (req: Request) => req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';

export async function currentAdmin(): Promise<Admin | null> {
  return adminFor((await cookies()).get(COOKIE)?.value);
}
export async function setSession(token: string | null): Promise<void> {
  (await cookies()).set(COOKIE, token ?? '', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: token ? SESSION_DAYS * 86400 : 0 });
}

function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  try { return !!origin && new URL(origin).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host')); } catch { return false; }
}

type Context = { params: Promise<Record<string, string>> };
/** Wraps a request that changes data: checks where it came from and turns errors into safe messages. */
export function action(fn: (req: Request, params: Record<string, string>) => Promise<unknown>) {
  return async (req: Request, ctx: Context) => {
    try {
      if (!sameOrigin(req)) throw new UserError('Open the site again and retry.', 403);
      return json((await fn(req, (await ctx.params) ?? {})) ?? { ok: true });
    } catch (e) {
      if (e instanceof UserError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Something went wrong on our side. Try again in a minute.' }, 500);
    }
  };
}
export function adminAction(fn: (req: Request, admin: Admin, params: Record<string, string>) => Promise<unknown>) {
  return action(async (req, params) => {
    const admin = await currentAdmin();
    if (!admin) throw new UserError('Sign in again to continue.', 401);
    return fn(req, admin, params);
  });
}
export async function body(req: Request): Promise<Record<string, unknown>> {
  const raw = await req.text();
  if (raw.length > 200_000) throw new UserError('That is too much to send at once.', 413);
  try { const v = JSON.parse(raw); if (v && typeof v === 'object') return v; } catch { /* falls through */ }
  throw new UserError('Something in that request was not readable.');
}
export function numberId(v: string): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) throw new UserError('Not found.', 404);
  return n;
}
