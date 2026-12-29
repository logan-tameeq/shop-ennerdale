# Directory design

Mock screens for the Shop Ennerdale directory (OFF-177). The built site follows them with a plainer style: fewer boxes, no category icons, and a sentence in place of filter buttons.

## Decisions

- One site with two views, **Map** and **Opening hours**. Both use the same filters and time.
- Green means open and red means closed. Text or shape always repeats the meaning.
- Food businesses can upload a menu photo or type in items, prices and sold-out status.
- **Get there** opens Google Maps, Waze, Apple Maps, Uber or Bolt.
- Two admins manage listings, approvals and stats.

## Screens

| Screen | Image |
| --- | --- |
| Directory, map | [directory-map.png](screens/directory-map.png) |
| Directory, opening hours | [directory-hours.png](screens/directory-hours.png) |
| Shop page, get there | [shop-get-there.png](screens/shop-get-there.png) |
| Phone, list | [phone-list.png](screens/phone-list.png) |
| Phone, map | [phone-map.png](screens/phone-map.png) |
| Phone, shop and menu | [phone-shop-menu.png](screens/phone-shop-menu.png) |
| Phone, get there | [phone-get-there.png](screens/phone-get-there.png) |
| List your business | [list-business.png](screens/list-business.png) |
| Menu and prices | [menu-editor.png](screens/menu-editor.png) |
| Admin, overview | [admin-overview.png](screens/admin-overview.png) |
| Admin, edit a listing | [admin-edit-listing.png](screens/admin-edit-listing.png) |

## Folders

- `screens/`: pictures of each screen.
- `canvas/`: source of the clickable mocks. The files need the design canvas they were made in, so they do not open on their own in a browser. Logos in the mocks load from that canvas.
- The listings and map data now live in [`data/listings.json`](../../data/listings.json) and [`public/ennerdale-map.json`](../../public/ennerdale-map.json). The site uses them.

## Known limits

- Admin stats are example figures. Example Kitchen and its menu are made up.
- Bolt has no official link that fills in the destination, as far as we found. The mock copies the address instead.
- Brand logos appear in the pictures. Check each brand's rules before launch.
- Steers and Debonairs are listed with the same phone number. Check which is right.

## Data credit

Map data © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright), and the [Overture Maps Foundation](https://overturemaps.org), release 2026-12-16.0.
