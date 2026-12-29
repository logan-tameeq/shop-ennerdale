import { getDb } from '@/lib/db';
import { currentAdmin } from '@/lib/http';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const missing = new Response('Not found', { status: 404 });
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return missing;
  const [file] = await (await getDb()).query('select type, data, live from shop.files where id = $1', [id]);
  if (!file || (!file.live && !(await currentAdmin()))) return missing;
  return new Response(Buffer.from(file.data, 'base64'), { headers: { 'Content-Type': file.type, 'Cache-Control': file.live ? 'public, max-age=31536000, immutable' : 'private, no-store' } });
}
