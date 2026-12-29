import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignIn } from '@/components/admin';
import { Brand } from '@/components/brand';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Set up', robots: { index: false } };
export default async function Setup() {
  if ((await (await getDb()).query('select 1 from shop.admins limit 1')).length) redirect('/admin/login');
  return <><header className="top"><Brand /></header><main className="page narrow"><h1>Set up the admin panel</h1><p className="lead">Create your own account first. You can add the second person after that.</p><SignIn setup /></main></>;
}
