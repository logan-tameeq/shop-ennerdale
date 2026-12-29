import { checkPassword, hashPassword, limit, login, startSession } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { adminAction, body, setSession } from '@/lib/http';
import { log } from '@/lib/shops';

/** Changing the password signs out every other device. */
export const POST = adminAction(async (req, admin) => {
  const b = await body(req);
  await limit('password', String(admin.id), 10, 15);
  await login(admin.email, String(b.current ?? '').slice(0, 200));
  const hash = await hashPassword(checkPassword(b.next));
  await (await getDb()).tx(async (q) => {
    await q('update shop.admins set password = $2 where id = $1', [admin.id, hash]);
    await q('delete from shop.sessions where admin_id = $1', [admin.id]);
    await log(q, admin.name, 'Changed their password');
  });
  await setSession(await startSession(admin.id));
});
