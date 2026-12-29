import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignIn } from '@/components/admin';
import { Brand } from '@/components/brand';
import { getDb } from '@/lib/db';
import { currentAdmin } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };
export default async function Login() {
  if (await currentAdmin()) redirect('/admin');
  if (!(await (await getDb()).query('select 1 from shop.admins limit 1')).length) redirect('/admin/setup');
  return <><header className="top"><Brand /></header><main className="page narrow"><h1>Sign in</h1><SignIn setup={false} /></main></>;
}
