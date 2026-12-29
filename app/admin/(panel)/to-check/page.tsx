import { Queue } from '@/components/admin';
import { requireAdmin } from '@/lib/guard';
import { listSubmissions } from '@/lib/shops';
export default async function QueuePage() { await requireAdmin(); return <Queue items={await listSubmissions()} />; }
