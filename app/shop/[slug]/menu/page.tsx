import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Brand } from '@/components/brand';
import { MenuForm } from '@/components/public-forms';
import { listShops } from '@/lib/shops';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Menu and prices' };
export default async function MenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, shop = (await listShops()).find((s) => s.slug === slug);
  if (!shop) notFound();
  return <><header className="top"><Brand /></header><main className="page"><h1>Menu and prices</h1><p className="lead">For {shop.name}. Upload a photo, type in your items, or do both. We check it before it goes live.</p><MenuForm shop={shop} /></main></>;
}
