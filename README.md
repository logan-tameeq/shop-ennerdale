# Shop Ennerdale

A directory of shops and businesses in Ennerdale, Johannesburg South. People can see what is open, phone a shop, read its menu and get there. Two admins look after the listings.

## Run it on your computer

You need Node.js 22.18 or newer.

```bash
npm install
SETUP_CODE="choose-a-long-phrase" npm run dev
```

Open http://localhost:3000. The first start creates a database in `.data/` and adds 57 listings. To create the first admin, open http://localhost:3000/admin/setup and enter your setup code.

## What it does

- **Visitors:** map, list and opening hours views, search that includes menu items, shop pages, and trips by Google Maps, Waze, Apple Maps, Uber or Bolt.
- **Owners:** send a new listing, a menu photo or typed prices. Anyone can report a mistake. Nothing goes live until an admin approves it.
- **Admins:** `/admin` has stats, a listing editor, the approval queue, people with access and a log of changes.

## Put it online

The site runs anywhere that runs Next.js, with any Postgres database.

1. Create a Postgres database and copy its connection string.
2. Set `DATABASE_URL` and `SETUP_CODE` on the host. See `.env.example`.
3. Run `npm run build`, then `npm start`. The first request creates the tables and adds the listings.
4. Open `/admin/setup`, create your account, then remove `SETUP_CODE`.

Put the site behind a host or proxy that sets `X-Forwarded-For` itself. Limits on repeated tries depend on that address.

Back up the database. It holds the listings, pictures and admin accounts.

## Check a change

```bash
npm run typecheck
npm test
npm run build && npm run test:e2e
```

The last command needs Playwright with Chromium. Set `E2E_DATABASE_URL` to an empty database to test against your own Postgres.

## Where things are

| Path | What |
| --- | --- |
| `app/` | Pages and API routes |
| `components/` | Map, directory, forms and admin screens |
| `lib/` | Opening hours, database, sign-in, checks on what people send |
| `data/listings.json` | Starting listings. Used only when the database is empty |
| `public/ennerdale-map.json` | Streets, parks and water, in metres from latitude -26.4165, longitude 27.8455 |
| `docs/design/` | Design screens and decisions |

## Good to know

- The listings come from public sources and are not confirmed. Tick **We confirmed these details** in the editor once you have phoned the shop.
- Stats count actions by day. They hold no names, addresses or device details. Visits by signed-in admins are not counted.
- Forms people send in, with their phone numbers, are kept for 90 days after you handle them. They are deleted the next time an admin handles an item after that.
- The Bolt button copies the address, because Bolt has no official link that fills in the destination, as far as we found.
- Public holidays are not handled. Shops show their normal hours.
- Brand logos in `public/logos/` belong to their owners. Check each brand's rules before launch.

## Data credit

Map data © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright), and the [Overture Maps Foundation](https://overturemaps.org), release 2026-12-16.0.
