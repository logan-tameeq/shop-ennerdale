// Runs the built site in a real browser. Needs `npm run build` first and Playwright with Chromium.
// Uses a throwaway built-in database, or the empty database in E2E_DATABASE_URL.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const port = process.env.E2E_PORT ?? '3411', url = `http://localhost:${port}`, data = mkdtempSync(join(tmpdir(), 'shop-e2e-'));
const shots = process.env.E2E_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const code = 'e2e-setup-code-123', pass = 'correct horse battery', pass2 = 'another long password';
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', port], { env: { ...process.env, DATABASE_URL: process.env.E2E_DATABASE_URL ?? '', DATA_DIR: join(data, 'pg'), SETUP_CODE: code }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; server.stdout.on('data', (d) => (log += d)); server.stderr.on('data', (d) => (log += d));

const step = async (name, fn) => { await fn(); console.log('ok  ', name); };
let browser;
try {
  for (let i = 0; ; i++) { try { if ((await fetch(url)).ok) break; } catch { /* starting */ } if (i > 60) throw new Error('server did not start'); await new Promise((r) => setTimeout(r, 500)); }
  browser = await chromium.launch();
  const errors = [];
  const watch = (p) => { p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) errors.push(m.text()); }); p.setDefaultTimeout(8000); return p; };
  const visitor = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = watch(await visitor.newPage());
  const shot = async (p, name) => { if (shots) { await p.waitForTimeout(350); await p.screenshot({ path: join(shots, `${name}.png`) }); } };
  const photo = await sharp({ create: { width: 900, height: 1200, channels: 3, background: '#f4e3b2' } }).withExif({ IFD0: { Make: 'SecretCamera' } }).jpeg().toBuffer();
  const picture = { name: 'menu.jpg', mimeType: 'image/jpeg', buffer: photo };

  await step('directory loads with the map and 57 places', async () => {
    await page.goto(url); await page.waitForSelector('.m-road'); await page.waitForSelector('.pin button');
    assert.equal(await page.locator('.list li').count(), 57);
    await shot(page, 'home');
  });
  await step('time of day changes what is open', async () => {
    const slider = page.getByLabel('Time of day');
    await slider.fill('600'); const ten = await page.locator('.count').textContent();
    await slider.fill('180'); const three = await page.locator('.count').textContent();
    assert.match(ten, /at 10:00/); assert.match(three, /^1 of 57 open at 03:00/); assert.notEqual(ten, three);
    await page.getByRole('button', { name: 'Back to now' }).click(); assert.match(await page.locator('.count').textContent(), /open now/);
  });
  await step('filters and search', async () => {
    await page.getByLabel('Type of place').selectOption({ label: 'food' }); assert.equal(await page.locator('.list li').count(), 8);
    await page.getByLabel('Type of place').selectOption('-1'); await page.getByRole('searchbox').fill('pharmacy'); assert.equal(await page.locator('.list li').count(), 4);
    await page.getByRole('searchbox').fill('unicorn grooming'); await page.getByText('Nothing matches that yet').waitFor(); await page.waitForTimeout(2200);
    await page.getByRole('button', { name: 'See every place' }).click(); assert.equal(await page.locator('.list li').count(), 57);
  });
  await step('shop page has its own link, phone number and trip links', async () => {
    await page.getByRole('link', { name: /KFC Ennerdale/ }).click(); await page.waitForURL('**/shop/kfc-ennerdale');
    assert.equal(await page.getByRole('link', { name: /Call 010 880 7721/ }).getAttribute('href'), 'tel:0108807721');
    await page.locator('.pin.on button').waitFor(); await shot(page, 'shop');
    await page.getByRole('button', { name: 'Get there' }).click(); const trip = page.getByRole('dialog');
    const href = (n) => trip.getByRole('link', { name: n }).getAttribute('href');
    assert.match(await href(/Google Maps/), /destination=-26\.40522,27\.83219/); assert.match(await href(/Waze/), /ll=-26\.40522,27\.83219&navigate=yes/); assert.match(await href(/Apple Maps/), /daddr=-26\.40522,27\.83219/);
    const drop = JSON.parse(new URL(await href(/Uber/)).searchParams.get('drop[0]')); assert.equal(drop.latitude, -26.40522); assert.equal(drop.addressLine1, 'KFC Ennerdale');
    await shot(page, 'get-there');
    await visitor.route(/google\.com|bolt\.eu/, (r) => r.fulfill({ body: 'ok' }));
    for (const n of [/Google Maps/, /Bolt/]) { const [pop] = await Promise.all([page.waitForEvent('popup'), trip.getByRole('link', { name: n }).click()]); await pop.close(); }
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^KFC Ennerdale, Marais Close/);
    await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'Back to results' }).click(); await page.waitForURL(`${url}/`);
    await page.goBack(); await page.getByRole('heading', { name: 'KFC Ennerdale' }).waitFor(); await page.goto(`${url}/shop/kfc-ennerdale`); assert.match(await page.title(), /KFC Ennerdale/);
  });
  await step('map groups zoom and pins open shops', async () => {
    await page.goto(url); await page.locator('.pin.many button').first().click(); await page.locator('.map-zoom').getByRole('button', { name: 'All' }).click();
    const before = await page.locator('.map-field > svg g').getAttribute('transform'); await page.mouse.move(1000, 500); await page.mouse.down(); await page.mouse.move(900, 420, { steps: 5 }); await page.mouse.up();
    assert.notEqual(await page.locator('.map-field > svg g').getAttribute('transform'), before); assert.equal(new URL(page.url()).pathname, '/');
  });
  await step('opening hours view', async () => { await page.getByRole('button', { name: 'Opening hours' }).click(); assert.equal(await page.locator('.tt-row').count(), 57); await page.getByLabel('Time of day').fill('1110'); await shot(page, 'hours'); });

  await step('owner sends a new listing', async () => {
    await page.goto(`${url}/list-your-business`); await page.getByLabel('Business name').fill("Test's Tuck Shop"); await page.getByLabel('Phone number').fill('0118550001'); await page.getByLabel('Street address').fill('5 Olympus Road');
    await page.getByRole('button', { name: 'Send for checking' }).click(); await page.getByRole('alert').filter({ hasText: 'Tap the map' }).waitFor();
    await page.locator('.map-field.picking').click({ position: { x: 300, y: 200 } }); await page.locator('.pin.chosen svg').waitFor(); await page.getByLabel('Logo or photo of the shop').setInputFiles(picture); await shot(page, 'list');
    await page.getByRole('button', { name: 'Send for checking' }).click(); await page.getByRole('heading', { name: 'Sent for checking' }).waitFor();
    assert.equal((await visitor.request.get(`${url}/shop/tests-tuck-shop`)).status(), 404);
  });
  await step('owner sends a menu, visitor sends a correction', async () => {
    await page.goto(`${url}/shop/akhalz-ennerdale/menu`); await page.getByLabel('Section name').fill('Kotas'); await page.getByLabel('Item name').fill('Dagwood special'); await page.getByLabel('Price in rand').fill('45,50');
    await page.getByLabel('Photo of the menu').setInputFiles(picture); await page.getByLabel('Your phone number').fill('0635007432'); await page.getByRole('button', { name: 'Send for checking' }).click(); await page.getByRole('heading', { name: 'Sent for checking' }).waitFor();
    await page.goto(`${url}/shop/dohar-supermarket`); await page.getByRole('button', { name: /Something wrong/ }).click(); await page.getByLabel('What needs to change?').fill('<b>Closes</b> at 20:00 now'); await page.getByRole('button', { name: 'Send', exact: true }).click(); await page.getByText('Thank you. We will check it.').waitFor();
  });

  const office = await browser.newContext({ viewport: { width: 1440, height: 900 } }), admin = watch(await office.newPage());
  await step('admin pages and actions are closed to visitors', async () => {
    for (const p of ['', '/listings', '/listings/1', '/listings/new', '/to-check', '/people']) { const r = await visitor.request.get(`${url}/admin${p}`, { maxRedirects: 0 }); assert.equal(r.status(), 307, p); }
    const h = { origin: url };
    for (const [m, p] of [['put', 'shops/1'], ['delete', 'shops/1'], ['post', 'shops'], ['post', 'submissions/1'], ['post', 'people'], ['delete', 'people/1'], ['post', 'upload'], ['post', 'password']]) assert.equal((await visitor.request[m](`${url}/api/admin/${p}`, { headers: h, data: {} })).status(), 401, p);
    assert.equal((await visitor.request.post(`${url}/api/admin/login`, { headers: { origin: 'https://evil.example' }, data: {} })).status(), 403);
  });
  await step('setup needs the code, and works once', async () => {
    await admin.goto(`${url}/admin`); await admin.waitForURL('**/admin/setup'); await admin.getByLabel('Setup code').fill('wrong'); await admin.getByLabel('Your name').fill('First'); await admin.getByLabel('Email').fill('First@Example.com'); await admin.getByLabel('Password').fill(pass);
    await admin.getByRole('button').click(); await admin.getByText('That setup code is not right.').waitFor(); await admin.getByLabel('Setup code').fill(code); await admin.getByRole('button').click(); await admin.getByRole('heading', { name: 'Last 30 days' }).waitFor();
    assert.equal((await visitor.request.post(`${url}/api/admin/setup`, { headers: { origin: url }, data: { code, name: 'X', email: 'x@example.com', password: pass } })).status(), 409);
    const c = (await office.cookies()).find((x) => x.name === 'shop_session'); assert.ok(c.httpOnly && c.secure && c.sameSite === 'Lax');
  });
  await step('stats show what visitors did', async () => {
    const t = await admin.locator('.summary').textContent(); assert.match(t, /1 visit led to/); assert.match(t, /1 trip by map and 1 ride/); await admin.getByText('unicorn grooming').waitFor(); await admin.getByRole('listitem').filter({ hasText: 'KFC Ennerdale' }).waitFor(); await shot(admin, 'admin');
  });
  await step('admin approves the listing and menu', async () => {
    await admin.getByRole('link', { name: /To check/ }).click(); await admin.getByRole('heading', { name: "New: Test's Tuck Shop" }).waitFor(); assert.equal(await admin.locator('.check').count(), 3); await shot(admin, 'to-check');
    const src = await admin.locator('.check-new img').getAttribute('src'); assert.equal((await visitor.request.get(url + src)).status(), 404); assert.equal((await office.request.get(url + src)).status(), 200);
    assert.ok(await admin.getByText('<b>Closes</b> at 20:00 now').isVisible());
    for (const n of [2, 1]) { await admin.getByRole('button', { name: 'Approve' }).first().click(); await admin.waitForFunction((k) => document.querySelectorAll('.check').length === k, n); }
    await admin.getByRole('button', { name: 'Mark as done' }).click(); await admin.getByText('All checked.').waitFor();
    const logo = await visitor.request.get(url + src); assert.equal(logo.status(), 200); assert.ok(!(await logo.body()).includes('SecretCamera'));
    await page.goto(url); await page.getByRole('searchbox').fill('dagwood'); assert.equal(await page.locator('.list li').count(), 1); await page.locator('.list a').click(); await page.getByText('R45.50').waitFor(); await page.locator('.menu-photo img').waitFor(); await shot(page, 'menu');
    await page.goto(`${url}/shop/tests-tuck-shop`); await page.getByRole('heading', { name: "Test's Tuck Shop" }).waitFor();
  });
  await step('admin edits, hides, adds and deletes listings', async () => {
    await admin.getByRole('link', { name: 'Listings' }).click(); await admin.getByLabel('Find a listing').fill('ringpharm'); await shot(admin, 'listings'); await admin.getByRole('link', { name: 'Ringpharm Pharmacy' }).click();
    assert.equal(await admin.getByLabel('Monday opens again').inputValue(), '14:00'); await admin.getByLabel('Phone number').fill('123'); await admin.getByRole('button', { name: 'Save' }).click(); await admin.getByText('Use a 10-digit').waitFor();
    await admin.getByLabel('Phone number').fill('011 855 0999'); await admin.getByLabel('Monday closes', { exact: true }).fill('12:30'); await admin.getByLabel('We confirmed these details').check(); await admin.getByRole('button', { name: 'Save' }).click(); await admin.getByText('Saved').waitFor(); await shot(admin, 'editor');
    await page.goto(`${url}/shop/ringpharm-pharmacy`); await page.getByText('Call 011 855 0999').waitFor(); await page.getByText('09:30 to 12:30, 14:00 to 19:00').waitFor(); assert.equal(await page.getByText('Phone ahead').count(), 0);
    await admin.getByLabel('Hide from the site').check(); await admin.getByRole('button', { name: 'Save' }).click(); await admin.getByText('Saved').waitFor(); assert.equal((await visitor.request.get(`${url}/shop/ringpharm-pharmacy`)).status(), 404);
    await admin.goto(`${url}/admin/listings/new`); await admin.getByLabel('Business name').fill('KFC Ennerdale'); await admin.getByLabel('Street address').fill('1 Percy Street'); await admin.locator('.map-field.picking').click({ position: { x: 200, y: 200 } }); await admin.getByLabel('I do not know the hours').check(); await admin.getByRole('button', { name: 'Save' }).click(); await admin.waitForURL('**/admin/listings');
    assert.equal((await visitor.request.get(`${url}/shop/kfc-ennerdale-2`)).status(), 200);
    await admin.getByLabel('Find a listing').fill('1 percy street'); await admin.getByRole('link', { name: 'KFC Ennerdale' }).click(); admin.once('dialog', (d) => d.accept()); await admin.getByRole('button', { name: 'Delete this listing' }).click(); await admin.waitForURL('**/admin/listings'); assert.equal((await visitor.request.get(`${url}/shop/kfc-ennerdale-2`)).status(), 404);
  });
  await step('second admin, password change and sign out', async () => {
    await admin.goto(`${url}/admin/people`); const add = admin.locator('form').first(); await add.getByLabel('Name').fill('Second'); await add.getByLabel('Email').fill('second@example.com'); await add.getByLabel('First password').fill(pass2); await add.getByRole('button').click(); await admin.getByText('Access given.').waitFor(); await shot(admin, 'people');
    const other = await browser.newContext(), two = watch(await other.newPage()); await two.goto(`${url}/admin`); await two.waitForURL('**/admin/login'); await two.getByLabel('Email').fill('second@example.com'); await two.getByLabel('Password').fill('nope'); await two.getByRole('button').click(); await two.getByText('not right').waitFor(); await two.getByLabel('Password').fill(pass2); await two.getByRole('button').click(); await two.getByRole('heading', { name: 'Last 30 days' }).waitFor();
    const ch = admin.locator('form').nth(1); await ch.getByLabel('Current password').fill(pass); await ch.getByLabel('New password').fill(`${pass} two`); await ch.getByRole('button').click(); await admin.getByText('Password changed.').waitFor();
    admin.once('dialog', (d) => d.accept()); await admin.getByRole('button', { name: 'Remove', exact: true }).click(); await admin.getByText('Access removed').waitFor(); await two.goto(`${url}/admin`); await two.waitForURL('**/admin/login');
    await admin.getByRole('button', { name: /Sign out/ }).click(); await admin.waitForURL('**/admin/login'); await admin.goto(`${url}/admin/people`); await admin.waitForURL('**/admin/login');
  });
  await step('spam trap, bad pictures and too many tries', async () => {
    const h = { origin: url }, post = (m) => visitor.request.post(`${url}/api/submissions`, { headers: h, multipart: m });
    assert.equal((await post({ kind: 'correction', website: 'spam', data: '{}' })).status(), 200);
    const bad = await post({ kind: 'menu', website: '', data: JSON.stringify({ slug: 'dohar-supermarket', contact: '0118550000', menu: [] }), image: { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<svg onload=alert(1)>') } }); assert.equal(bad.status(), 400); assert.match(await bad.text(), /could not be read/);
    let last; for (let i = 0; i < 12; i++) last = await visitor.request.post(`${url}/api/admin/login`, { headers: h, data: { email: 'first@example.com', password: 'x' } }); assert.equal(last.status(), 429);
  });
  await step('phone layout has no sideways scroll', async () => {
    const mob = await browser.newContext({ ...devices['iPhone 13'] }), m = watch(await mob.newPage()); const flat = async (n) => { assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), n); await shot(m, `phone-${n}`); };
    await m.goto(url); await m.waitForSelector('.list li'); await flat('list'); await m.getByRole('button', { name: 'Map', exact: true }).tap(); await m.waitForSelector('.m-road'); await flat('map'); await m.getByRole('button', { name: 'Opening hours' }).tap(); await flat('hours');
    await m.goto(`${url}/shop/akhalz-ennerdale`); await flat('shop'); await m.getByRole('button', { name: 'Get there' }).tap(); await flat('trip'); for (const [p, n] of [['/list-your-business', 'form'], ['/shop/akhalz-ennerdale/menu', 'menu-form'], ['/admin/login', 'login']]) { await m.goto(url + p); await flat(n); }
  });
  assert.deepEqual(errors, []);
  console.log('all passed');
} catch (e) { console.error(e); console.error(log.slice(-3000)); process.exitCode = 1; } finally { await browser?.close(); server.kill(); rmSync(data, { recursive: true, force: true }); }
