import { checkPassword, hashPassword } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { adminAction, body } from '@/lib/http';
import { log } from '@/lib/shops';
import { email, text, UserError } from '@/lib/validate';

export const POST = adminAction(async (req, admin) => {
  const b = await body(req);
  const name = text(b.name, 'a name', 60), mail = email(b.email), hash = await hashPassword(checkPassword(b.password));
  await (await getDb()).tx(async (q) => {
    const [row] = await q('insert into shop.admins (email, name, password) values ($1,$2,$3) on conflict (email) do nothing returning id', [mail, name, hash]);
    if (!row) throw new UserError('Someone with that email already has access.', 409);
    await log(q, admin.name, `Gave ${name} access`);
  });
});
