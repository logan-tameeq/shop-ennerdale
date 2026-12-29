import { limit } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { MAX_UPLOAD, saveImage } from '@/lib/files';
import { action, visitor } from '@/lib/http';
import { addSubmission } from '@/lib/shops';
import { menu, phone, shop, text, UserError } from '@/lib/validate';

/** Listings, menus and corrections from the public. Nothing goes live until an admin approves it. */
export const POST = action(async (req) => {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_UPLOAD + 300_000) throw new UserError('Choose a picture smaller than 4 MB.', 413);
  const form = await req.formData();
  // People never see this field. Only automated spam fills it in.
  if (form.get('website')) return;
  await limit('submission', visitor(req), 8, 60);
  let data: Record<string, unknown>;
  try { data = JSON.parse(String(form.get('data'))); } catch { throw new UserError('Something in that request was not readable.'); }
  const file = form.get('image'), hasFile = file instanceof File && file.size > 0;
  const kind = form.get('kind');
  if (kind === 'new') {
    const s = shop({ ...(data as object), logo: '', menuPhoto: '', menu: [], confirmed: false, hidden: false });
    if (!s.phone) throw new UserError('Add a phone number so we can check the details with you.');
    if (hasFile) s.logo = await saveImage(file, 400, false);
    await addSubmission('new', null, s.phone, { shop: s });
    return;
  }
  const [row] = await (await getDb()).query('select id from shop.shops where slug = $1 and not hidden', [String(data.slug ?? '')]);
  if (!row) throw new UserError('That listing no longer exists.', 404);
  if (kind === 'menu') {
    const contact = phone(data.contact, true), items = menu(data.menu);
    if (!items.length && !hasFile) throw new UserError('Add at least one item, or a photo of the menu.');
    await addSubmission('menu', row.id, contact, { menu: items, menuPhoto: hasFile ? await saveImage(file, 1600, false) : '' });
    return;
  }
  if (kind === 'correction') {
    await addSubmission('correction', row.id, phone(data.contact), { message: text(data.message, 'what needs to change', 1000) });
    return;
  }
  throw new UserError('Unknown form.');
});
