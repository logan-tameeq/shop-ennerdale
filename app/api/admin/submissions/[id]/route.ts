import { adminAction, body, numberId } from '@/lib/http';
import { closeSubmission } from '@/lib/shops';

export const POST = adminAction(async (req, admin, { id }) => closeSubmission(numberId(id), (await body(req)).approve === true, admin.name));
