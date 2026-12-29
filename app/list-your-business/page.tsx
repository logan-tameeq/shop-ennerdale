import type { Metadata } from 'next';
import { Brand } from '@/components/brand';
import { ListingForm } from '@/components/public-forms';

export const metadata: Metadata = { title: 'List your business' };
export default function ListPage() {
  return <><header className="top"><Brand /></header><main className="page"><h1>Put your shop on the map</h1><p className="lead">It is free. We phone you to check the details before your listing goes live.</p><ListingForm /></main></>;
}
