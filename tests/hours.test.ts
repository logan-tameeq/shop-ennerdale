import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayText, isOpen, nowInSA, parseClock, span, status, type Week } from '../lib/hours.ts';

const week = (f: (i: number) => [number, number][]): Week => Array.from({ length: 7 }, (_, i) => f(i));
const shop = week((i) => (i < 5 ? [[480, 780], [840, 1020]] : i === 5 ? [[540, 780]] : []));

test('open, closing soon and closed on a split day', () => {
  assert.deepEqual(status(shop, 0, 600), { state: 'open', text: 'Open until 13:00' });
  assert.deepEqual(status(shop, 0, 720), { state: 'soon', text: 'Closes soon, 13:00' });
  assert.deepEqual(status(shop, 0, 800), { state: 'closed', text: 'Closed, opens 14:00' });
  assert.equal(isOpen(shop, 0, 780), false);
  assert.equal(isOpen(shop, 0, 480), true);
});
test('names the next day that opens', () => {
  assert.equal(status(shop, 5, 800).text, 'Closed, opens Mon 08:00');
  assert.equal(status(week(() => []), 2, 600).text, 'Closed');
  assert.equal(status(null, 2, 600).state, 'unknown');
});
test('hours that run past midnight', () => {
  const tavern = week((i) => (i === 4 ? [[1080, 1560]] : []));
  assert.equal(status(tavern, 4, 1380).text, 'Open until 02:00');
  assert.equal(status(tavern, 5, 60).text, 'Closes soon, 02:00');
  assert.equal(isOpen(tavern, 5, 120), false);
  assert.equal(isOpen(tavern, 4, 60), false);
  const sunday = week((i) => (i === 6 ? [[1200, 1500]] : []));
  assert.equal(isOpen(sunday, 0, 30), true);
});
test('24 hour places', () => {
  const all = week(() => [[0, 1440]]);
  assert.equal(status(all, 3, 1430).text, 'Open 24 hours');
  assert.equal(dayText(all, 3), 'All day');
  assert.deepEqual(span(0, 0), [0, 1440]);
  assert.deepEqual(span(1080, 120), [1080, 1560]);
});
test('clock and South African time', () => {
  assert.equal(parseClock('24:00'), 1440);
  assert.equal(parseClock('24:01'), null);
  assert.equal(parseClock('9:75'), null);
  assert.deepEqual(nowInSA(Date.UTC(2026, 11, 27, 22, 30)), { day: 0, t: 30, date: '2026-12-28' });
});
