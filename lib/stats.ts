import { getDb } from './db.ts';
import { nowInSA } from './hours.ts';

export interface Stats {
  days: { day: string; visits: number }[]; visits: number; shops: number; calls: number; directions: number; rides: number;
  top: { name: string; count: number }[]; missing: { term: string; count: number }[];
}
export async function getStats(range: number): Promise<Stats> {
  const db = await getDb(), today = nowInSA().date;
  const from = new Date(Date.parse(today) - (range - 1) * 86400_000).toISOString().slice(0, 10);
  const [totals, daily, top, missing] = await Promise.all([
    db.query('select type, count(*)::int as n from shop.events where day >= $1::date group by type', [from]),
    db.query(`select to_char(day, 'YYYY-MM-DD') as day, count(*)::int as n from shop.events where type = 'visit' and day >= $1::date group by day`, [from]),
    db.query(`select s.name, count(*)::int as n from shop.events e join shop.shops s on s.id = e.shop_id where e.day >= $1::date and e.type in ('call','google','waze','apple','uber','bolt') group by s.id, s.name order by n desc, s.name limit 6`, [from]),
    db.query(`select term, count(*)::int as n from shop.events where type = 'search_miss' and day >= $1::date group by term order by n desc, term limit 8`, [from]),
  ]);
  const n = (...types: string[]) => totals.filter((r) => types.includes(r.type)).reduce((a, r) => a + r.n, 0);
  const byDay = new Map(daily.map((r) => [r.day, r.n]));
  return {
    days: Array.from({ length: range }, (_, i) => { const day = new Date(Date.parse(from) + i * 86400_000).toISOString().slice(0, 10); return { day, visits: byDay.get(day) ?? 0 }; }),
    visits: n('visit'), shops: n('shop'), calls: n('call'), directions: n('google', 'waze', 'apple'), rides: n('uber', 'bolt'),
    top: top.map((r) => ({ name: r.name, count: r.n })), missing: missing.map((r) => ({ term: r.term, count: r.n })),
  };
}
