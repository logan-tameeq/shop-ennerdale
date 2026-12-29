import { getDb, type Query, type Row } from './db.ts';
import { slugify } from './seed.ts';
import type { Shop, ShopInput, Submission } from './types.ts';
import { UserError } from './validate.ts';

const toShop = (r: Row): Shop => ({
  id: r.id, slug: r.slug, name: r.name, category: r.category, area: r.area, address: r.address, phone: r.phone, lat: r.lat, lon: r.lon,
  hours: r.hours ? JSON.parse(r.hours) : null, logo: r.logo, menuPhoto: r.menu_photo, menu: JSON.parse(r.menu), confirmed: r.confirmed, hidden: r.hidden,
});

export async function listShops(all = false): Promise<Shop[]> {
  const db = await getDb();
  return (await db.query(`select * from shop.shops ${all ? '' : 'where not hidden'} order by lower(name)`)).map(toShop);
}

export async function log(q: Query, who: string, what: string): Promise<void> {
  await q('insert into shop.audit (who, what) values ($1, $2)', [who, what]);
}

/** Pictures stay private until a listing uses them. */
async function publish(q: Query, ...paths: string[]): Promise<void> {
  for (const p of paths) if (p.startsWith('/files/')) await q('update shop.files set live = true where id = $1', [p.slice(7)]);
}

const COLUMNS = 'name, category, area, address, phone, lat, lon, hours, logo, menu_photo, menu, confirmed, hidden';
const values = (s: ShopInput) => [s.name, s.category, s.area, s.address, s.phone, s.lat, s.lon, s.hours && JSON.stringify(s.hours), s.logo, s.menuPhoto, JSON.stringify(s.menu), s.confirmed, s.hidden];

async function insert(q: Query, s: ShopInput): Promise<Shop> {
  const base = slugify(s.name);
  const taken = new Set((await q('select slug from shop.shops where slug = $1 or slug like $2', [base, `${base}-%`])).map((r) => r.slug));
  let slug = base;
  for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
  await publish(q, s.logo, s.menuPhoto);
  const [row] = await q(`insert into shop.shops (slug, ${COLUMNS}) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning *`, [slug, ...values(s)]);
  return toShop(row);
}

export async function createShop(s: ShopInput, who: string): Promise<Shop> {
  return (await getDb()).tx(async (q) => { const made = await insert(q, s); await log(q, who, `Added ${s.name}`); return made; });
}

export async function updateShop(id: number, s: ShopInput, who: string): Promise<Shop> {
  return (await getDb()).tx(async (q) => {
    await publish(q, s.logo, s.menuPhoto);
    const [row] = await q(`update shop.shops set (${COLUMNS}, updated_at) = ($2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, now()) where id = $1 returning *`, [id, ...values(s)]);
    if (!row) throw new UserError('That listing no longer exists.', 404);
    await log(q, who, `Edited ${s.name}`);
    return toShop(row);
  });
}

export async function deleteShop(id: number, who: string): Promise<void> {
  await (await getDb()).tx(async (q) => {
    const [row] = await q('delete from shop.shops where id = $1 returning name', [id]);
    if (!row) throw new UserError('That listing no longer exists.', 404);
    await log(q, who, `Deleted ${row.name}`);
  });
}

export async function listSubmissions(): Promise<Submission[]> {
  const rows = await (await getDb()).query(`select s.*, p.name as shop_name from shop.submissions s left join shop.shops p on p.id = s.shop_id where s.status = 'waiting' order by s.id`);
  return rows.map((r) => ({ id: r.id, kind: r.kind, shopId: r.shop_id, shopName: r.shop_name ?? '', contact: r.contact, createdAt: new Date(r.created_at).toISOString(), payload: JSON.parse(r.payload) }));
}

export async function addSubmission(kind: string, shopId: number | null, contact: string, payload: Submission['payload']): Promise<void> {
  await (await getDb()).query('insert into shop.submissions (kind, shop_id, contact, payload) values ($1,$2,$3,$4)', [kind, shopId, contact, JSON.stringify(payload)]);
}

export async function closeSubmission(id: number, approve: boolean, who: string): Promise<void> {
  await (await getDb()).tx(async (q) => {
    // The status check in the update stops two admins handling the same item twice.
    const [s] = await q(`update shop.submissions set status = $2, closed_at = now() where id = $1 and status = 'waiting' returning *`, [id, approve ? 'approved' : 'declined']);
    if (!s) throw new UserError('Someone has already handled this one.', 409);
    const p: Submission['payload'] = JSON.parse(s.payload);
    const name = p.shop?.name ?? (await q('select name from shop.shops where id = $1', [s.shop_id]))[0]?.name ?? 'a listing';
    if (approve && s.kind === 'new' && p.shop) await insert(q, p.shop);
    if (approve && s.kind === 'menu') {
      if (p.menuPhoto) { await publish(q, p.menuPhoto); await q('update shop.shops set menu_photo = $2, updated_at = now() where id = $1', [s.shop_id, p.menuPhoto]); }
      if (p.menu?.length) await q('update shop.shops set menu = $2, updated_at = now() where id = $1', [s.shop_id, JSON.stringify(p.menu)]);
    }
    // Owners' phone numbers and unused pictures are not kept for longer than we need them.
    await q("delete from shop.submissions where closed_at < now() - interval '90 days'");
    await q(`delete from shop.files f where not live and created_at < now() - interval '1 day'
      and not exists (select 1 from shop.submissions s where s.status = 'waiting' and s.payload like '%' || f.id::text || '%')`);
    const kind = { new: 'new listing', menu: 'menu', correction: 'correction' }[s.kind as string];
    await log(q, who, s.kind === 'correction' ? `Closed a correction for ${name}` : `${approve ? 'Approved' : 'Declined'} the ${kind} for ${name}`);
  });
}
