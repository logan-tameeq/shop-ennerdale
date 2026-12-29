# Working in this repository

Read `README.md` first for how to run, test and deploy.

- Run `npm run typecheck`, `npm test`, then `npm run build && npm run test:e2e` before asking for review.
- Every admin page calls `requireAdmin()` and every admin API route uses `adminAction()`. A layout does not protect the pages under it.
- Check everything people send in `lib/validate.ts`. Throw `UserError` for messages that are safe to show.
- Add database changes to `lib/schema.ts` as statements that can run again safely. SQL must work on Postgres and on the built-in PGlite. New tables need row level security.
- Hours are minutes from midnight, Monday first. An end after 1440 runs into the next day. Use `lib/hours.ts` and South African time.
- Green means open and red means closed. Always repeat the meaning in text or shape, and do not use those colours for anything else on public pages.
- Style: plain lines and type. No card grids, pill buttons, gradients or decorative icons.
- Do not store personal details in `shop.events`.
- Track work in the Linear project Shop Ennerdale. Use a branch and a pull request.
