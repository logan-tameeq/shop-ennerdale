import { notFound } from 'next/navigation';
import { Editor } from '@/components/admin';
import { requireAdmin } from '@/lib/guard';
import { listShops } from '@/lib/shops';
export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params, shop = (await listShops(true)).find((s) => String(s.id) === id);
  if (!shop) notFound();
  return <Editor key={shop.id} shop={shop} />;
}
