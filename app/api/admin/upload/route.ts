import { MAX_UPLOAD, saveImage } from '@/lib/files';
import { adminAction } from '@/lib/http';
import { UserError } from '@/lib/validate';

export const POST = adminAction(async (req) => {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_UPLOAD + 100_000) throw new UserError('Choose a picture smaller than 4 MB.', 413);
  const form = await req.formData();
  return { url: await saveImage(form.get('image'), form.get('use') === 'menu' ? 1600 : 400, false) };
});
