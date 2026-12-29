import { Listings } from '@/components/admin';
import { requireAdmin } from '@/lib/guard';
import { listShops } from '@/lib/shops';
export default async function ListingsPage() { await requireAdmin(); return <Listings shops={await listShops(true)} />; }
