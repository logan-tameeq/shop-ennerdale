import { adminAction, body, numberId } from '@/lib/http';
import { deleteShop, updateShop } from '@/lib/shops';
import { shop } from '@/lib/validate';

export const PUT = adminAction(async (req, admin, { id }) => updateShop(numberId(id), shop(await body(req)), admin.name));
export const DELETE = adminAction(async (_, admin, { id }) => deleteShop(numberId(id), admin.name));
