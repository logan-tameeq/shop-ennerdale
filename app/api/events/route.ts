import { limit } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { nowInSA } from '@/lib/hours';
import { action, body, currentAdmin, visitor } from '@/lib/http';
import { EVENTS, type EventType } from '@/lib/types';
import { UserError } from '@/lib/validate';

/** Counts what people do. No names, addresses or device details are stored. */
export const POST = action(async (req) => {
  const { type, slug, term } = await body(req);
  if (!EVENTS.includes(type as EventType)) throw new UserError('Unknown event.');
  if (await currentAdmin()) return;
  await limit('event', visitor(req), 300, 60);
  const db = await getDb();
  let shopId: number | null = null, word: string | null = null;
  if (type === 'search_miss') {
    word = String(term ?? '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 40);
    // Skip anything that could be a phone number, ID number or email address.
    if (word.length < 3 || /\d{4}|@/.test(word)) return;
  } else if (type !== 'visit') {
    const [row] = await db.query('select id from shop.shops where slug = $1 and not hidden', [String(slug ?? '')]);
    if (!row) return;
    shopId = row.id;
  }
  await db.query('insert into shop.events (type, shop_id, term, day) values ($1, $2, $3, $4::date)', [type, shopId, word, nowInSA().date]);
});
