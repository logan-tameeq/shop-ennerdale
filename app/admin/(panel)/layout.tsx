import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminNav } from '@/components/admin';
import { getDb } from '@/lib/db';
import { currentAdmin } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin', robots: { index: false } };
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  if (!admin) redirect('/admin/login');
  const [{ n }] = await (await getDb()).query("select count(*)::int as n from shop.submissions where status = 'waiting'");
  return <><AdminNav name={admin.name} waiting={n} /><main className="admin">{children}</main></>;
}
