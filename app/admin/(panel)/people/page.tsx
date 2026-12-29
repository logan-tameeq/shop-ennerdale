import { People } from '@/components/admin';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/guard';
export default async function PeoplePage() {
  const me = await requireAdmin(), db = await getDb();
  const people = await db.query('select id, name, email from shop.admins order by id'), log = await db.query('select who, what, created_at from shop.audit order by id desc limit 30');
  return <People me={me.id} people={people.map((p) => ({ id: p.id, name: p.name, email: p.email }))} log={log.map((l) => ({ who: l.who, what: l.what, at: new Date(l.created_at).toISOString() }))} />;
}
