import { Editor } from '@/components/admin';
import { requireAdmin } from '@/lib/guard';
export default async function NewPage() { await requireAdmin(); return <Editor shop={null} />; }
