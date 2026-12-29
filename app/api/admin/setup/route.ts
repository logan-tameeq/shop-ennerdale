import { checkPassword, hashPassword, limit, sameSecret, startSession } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { action, body, setSession, visitor } from '@/lib/http';
import { log } from '@/lib/shops';
import { email, text, UserError } from '@/lib/validate';

export const POST = action(async (req) => {
  await limit('setup', visitor(req), 8, 15);
  const b = await body(req), code = process.env.SETUP_CODE ?? '';
  if (code.length < 12 || !sameSecret(String(b.code ?? ''), code)) throw new UserError('That setup code is not right.', 403);
  const name = text(b.name, 'your name', 60), mail = email(b.email), hash = await hashPassword(checkPassword(b.password));
  const id = await (await getDb()).tx(async (q) => {
    await q('lock table shop.admins in exclusive mode');
    if ((await q('select 1 from shop.admins limit 1')).length) throw new UserError('An admin already exists. Sign in instead.', 409);
    const [row] = await q('insert into shop.admins (email, name, password) values ($1,$2,$3) returning id', [mail, name, hash]);
    await log(q, name, 'Set up the admin panel');
    return row.id as number;
  });
  await setSession(await startSession(id));
});
