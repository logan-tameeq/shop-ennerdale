import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Directory } from '@/components/directory';
import { nowInSA } from '@/lib/hours';
import { listShops } from '@/lib/shops';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params, s = (await listShops()).find((x) => x.slug === slug);
  return s ? { title: s.name, description: `${s.name}, ${s.address}, Ennerdale. Phone number, opening hours and directions.` } : {};
}
export default async function ShopPage({ params }: Props) {
  const { slug } = await params, shops = await listShops();
  if (!shops.some((s) => s.slug === slug)) notFound();
  return <Directory shops={shops} start={nowInSA()} />;
}
