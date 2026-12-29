import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { getDb } from './db.ts';
import { UserError } from './validate.ts';

export const MAX_UPLOAD = 4 * 1024 * 1024;

/** Re-draws the picture, which drops hidden data such as where a photo was taken. */
export async function saveImage(file: unknown, width: number, live: boolean): Promise<string> {
  if (!(file instanceof File) || !file.size) throw new UserError('Choose a picture.');
  if (file.size > MAX_UPLOAD) throw new UserError('Choose a picture smaller than 4 MB.');
  let out: Buffer;
  try {
    const img = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 });
    const { format } = await img.metadata();
    if (!format || !['jpeg', 'png', 'webp'].includes(format)) throw new Error('format');
    out = await img.rotate().resize({ width, height: width * 2, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch { throw new UserError('That picture could not be read. Use a JPG, PNG or WebP.'); }
  const id = randomUUID();
  await (await getDb()).query('insert into shop.files (id, type, data, live) values ($1, $2, $3, $4)', [id, 'image/webp', out.toString('base64'), live]);
  return `/files/${id}`;
}
