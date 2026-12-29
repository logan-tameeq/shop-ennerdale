import { getDb } from '@/lib/db';
import { adminAction, numberId } from '@/lib/http';
import { log } from '@/lib/shops';
import { UserError } from '@/lib/validate';

export const DELETE = adminAction(async (_, admin, { id }) => {
  if (numberId(id) === admin.id) throw new UserError('You cannot remove yourself. Ask the other admin.');
  await (await getDb()).tx(async (q) => {
    const [row] = await q('delete from shop.admins where id = $1 returning name', [numberId(id)]);
    if (!row) throw new UserError('That person no longer has access.', 404);
    await log(q, admin.name, `Removed access for ${row.name}`);
  });
});
