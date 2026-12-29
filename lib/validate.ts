import type { Week } from './hours.ts';
import { AREAS, BOUNDS, CATEGORIES, type MenuSection, type ShopInput } from './types.ts';

/** A message that is safe to show to the person who sent the request. */
export class UserError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

export function text(value: unknown, label: string, max: number, required = true): string {
  const s = typeof value === 'string' ? value.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').trim() : '';
  if (required && !s) throw new UserError(`Add ${label}.`);
  if (s.length > max) throw new UserError(`Shorten ${label} to ${max} characters.`);
  return s;
}

export function phone(value: unknown, required = false): string {
  const raw = text(value, 'a phone number', 30, required);
  if (!raw) return '';
  const digits = raw.replace(/[\s()-]/g, '').replace(/^\+?27(?=\d{9}$)/, '0');
  if (!/^0\d{9}$/.test(digits)) throw new UserError('Use a 10-digit South African phone number, like 011 855 0000.');
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}

export function email(value: unknown): string {
  const s = text(value, 'an email address', 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new UserError('Check the email address.');
  return s;
}

export function week(value: unknown): Week | null {
  if (value === null || value === undefined) return null;
  const bad = () => new UserError('Check the opening hours.');
  if (!Array.isArray(value) || value.length !== 7) throw bad();
  return value.map((day) => {
    if (!Array.isArray(day) || day.length > 3) throw bad();
    const spans = day.map((s): [number, number] => {
      if (!Array.isArray(s) || s.length !== 2 || !s.every(Number.isInteger)) throw bad();
      const [a, b] = s as [number, number];
      if (a < 0 || a >= 1440 || b <= a || b > a + 1440) throw bad();
      return [a, b];
    }).sort((x, y) => x[0] - y[0]);
    if (spans.some((s, i) => i > 0 && s[0] < spans[i - 1][1])) throw new UserError('Two sets of hours on the same day overlap.');
    return spans;
  });
}

export function menu(value: unknown): MenuSection[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value) || value.length > 30) throw new UserError('Check the menu.');
  return value.map((s): MenuSection => {
    const items = (s as MenuSection)?.items;
    if (!Array.isArray(items) || items.length > 100) throw new UserError('Check the menu.');
    return {
      name: text((s as MenuSection).name, 'a name for each menu section', 60),
      items: items.filter((i) => i && (String(i.name ?? '').trim() || i.price)).map((i) => {
        const price = i.price === null || i.price === undefined || (i.price as unknown) === '' ? null : Number(i.price);
        if (price !== null && (!Number.isFinite(price) || price < 0 || price > 100000)) throw new UserError(`Check the price of ${String(i.name).slice(0, 40)}.`);
        return { name: text(i.name, 'a name for each menu item', 80), about: text(i.about, 'the item description', 160, false), price: price === null ? null : Math.round(price * 100) / 100, soldOut: i.soldOut === true };
      }),
    };
  }).filter((s) => s.items.length);
}

/** Only our own files can be used as pictures. */
export function image(value: unknown): string {
  const s = typeof value === 'string' ? value : '';
  if (s && !/^\/(files\/[0-9a-f-]{36}|logos\/[a-z0-9-]+\.(svg|png|jpg))$/.test(s)) throw new UserError('Upload the picture again.');
  return s;
}

export function shop(value: unknown): ShopInput {
  const v = (value ?? {}) as Partial<ShopInput>;
  const lat = Number(v.lat), lon = Number(v.lon);
  if (!(CATEGORIES as readonly string[]).includes(v.category ?? '')) throw new UserError('Choose a type of business.');
  if (!(AREAS as readonly string[]).includes(v.area ?? '')) throw new UserError('Choose a part of Ennerdale.');
  if (!(lat >= BOUNDS.south && lat <= BOUNDS.north && lon >= BOUNDS.west && lon <= BOUNDS.east)) throw new UserError('Place the pin inside Ennerdale on the map.');
  return {
    name: text(v.name, 'the business name', 80), category: v.category!, area: v.area!, address: text(v.address, 'the street address', 160),
    phone: phone(v.phone), lat, lon, hours: week(v.hours), logo: image(v.logo), menuPhoto: image(v.menuPhoto), menu: menu(v.menu),
    confirmed: v.confirmed === true, hidden: v.hidden === true,
  };
}
