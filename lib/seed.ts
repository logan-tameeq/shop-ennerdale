import listings from '../data/listings.json' with { type: 'json' };
import type { Query } from './db.ts';
import { parseClock, type Week } from './hours.ts';

const LOGOS: Record<string, string> = {
  'KFC Ennerdale': 'kfc.svg', 'The Fish & Chip Co': 'fish-and-chip-co.png', Jwayelani: 'jwayelani.png', 'PEP Ennerdale': 'pep.svg',
  'Steers Ennerdale': 'steers.jpg', 'Capitec Bank': 'capitec.svg', 'Engen Ennerdale': 'engen.svg', Ackermans: 'ackermans.svg',
};
const KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

export function slugify(name: string): string {
  return name.normalize('NFKD').toLowerCase().replace(/['’\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '') || 'shop';
}

export async function seed(q: Query): Promise<void> {
  for (const l of listings) {
    const hours = l.hours as Record<string, string[][]> | null;
    const week: Week | null = hours && KEYS.map((k) => hours[k].map(([a, b]): [number, number] => {
      const from = parseClock(a)!, to = parseClock(b)!;
      return [from, to === 0 ? 1440 : to];
    }));
    await q(`insert into shop.shops (slug, name, category, area, address, phone, lat, lon, hours, logo) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [slugify(l.name), l.name, l.category, l.area, l.address, l.phone ?? '', l.latitude, l.longitude, week && JSON.stringify(week), LOGOS[l.name] ? `/logos/${LOGOS[l.name]}` : '']);
  }
}
