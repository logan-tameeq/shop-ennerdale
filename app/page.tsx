import { Directory } from '@/components/directory';
import { nowInSA } from '@/lib/hours';
import { listShops } from '@/lib/shops';

export const dynamic = 'force-dynamic';
export default async function Home() {
  return <Directory shops={await listShops()} start={nowInSA()} />;
}
