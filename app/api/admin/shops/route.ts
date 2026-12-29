import { adminAction, body } from '@/lib/http';
import { createShop } from '@/lib/shops';
import { shop } from '@/lib/validate';

export const POST = adminAction(async (req, admin) => createShop(shop(await body(req)), admin.name));
