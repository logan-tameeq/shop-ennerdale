import assert from 'node:assert/strict';
import { test } from 'node:test';
import listings from '../data/listings.json' with { type: 'json' };
import { slugify } from '../lib/seed.ts';
import { AREAS, CATEGORIES } from '../lib/types.ts';
import { image, menu, phone, shop, text, week } from '../lib/validate.ts';

const good = { name: 'Test Shop', category: 'Food', area: AREAS[0], address: '1 Town Road', phone: '+27 11 855 0000', lat: -26.41, lon: 27.84, hours: null, menu: [] };

test('phone numbers', () => {
  assert.equal(phone('+27 11 855 0000'), '011 855 0000');
  assert.equal(phone('(011) 855-0000'), '011 855 0000');
  assert.equal(phone(''), '');
  for (const bad of ['12345', '011 855 000', 'call me', '+1 555 123 4567']) assert.throws(() => phone(bad));
  assert.throws(() => phone('', true));
});
test('a listing', () => {
  assert.equal(shop(good).phone, '011 855 0000');
  for (const bad of [{ name: ' ' }, { category: 'Nope' }, { area: '' }, { lat: 0 }, { lon: Number.NaN }, { logo: 'https://evil.example/x.png' }, { logo: '/logos/../secret' }]) assert.throws(() => shop({ ...good, ...bad }), JSON.stringify(bad));
  assert.throws(() => shop(null));
});
test('hours', () => {
  assert.throws(() => week([[]]));
  assert.throws(() => week([[[480, 700], [600, 900]], [], [], [], [], [], []]), /overlap/);
  assert.throws(() => week([[[480, 480]], [], [], [], [], [], []]));
  assert.throws(() => week([[['8', 9]], [], [], [], [], [], []]));
  assert.equal(week(null), null);
});
test('menus drop empty rows and reject bad prices', () => {
  const m = menu([{ name: 'Kotas', items: [{ name: 'Quarter', price: 25.555, about: '' }, { name: '', price: null }] }, { name: 'Empty', items: [] }]);
  assert.equal(m.length, 1);
  assert.deepEqual(m[0].items, [{ name: 'Quarter', about: '', price: 25.56, soldOut: false }]);
  assert.throws(() => menu([{ name: 'A', items: [{ name: 'B', price: -1 }] }]));
  assert.throws(() => menu([{ name: 'A', items: [{ name: 'B', price: Number.NaN }] }]));
});
test('text and pictures', () => {
  assert.equal(text('  a\u202eb\u0000 ', 'x', 9), 'a b');
  assert.throws(() => text('abcdef', 'x', 3));
  assert.equal(image('/files/123e4567-e89b-12d3-a456-426614174000').length, 43);
  assert.throws(() => image('javascript:alert(1)'));
});
test('the starting listings are usable', () => {
  assert.equal(listings.length, 57);
  assert.equal(new Set(listings.map((l) => slugify(l.name))).size, 57);
  for (const l of listings) {
    assert.ok((CATEGORIES as readonly string[]).includes(l.category) && (AREAS as readonly string[]).includes(l.area), l.name);
    shop({ ...good, name: l.name, phone: l.phone ?? '', lat: l.latitude, lon: l.longitude });
  }
  assert.equal(slugify("Mr. Tutu's Hair & Beauty"), 'mr-tutus-hair-and-beauty');
});
