# Ram Bhawan Ledger

Public accountability portal for Ram Bhawan, BITS Pilani: the HRep's 23 manifesto promises, complaints with public ticket numbers, washroom rosters and floor map, sports gear, a buy/sell/lend board, notices, vending requests, lost & found and a staff directory.

Runs on one Cloudflare Worker: Hono for the API, D1 for data, and a React page served as static assets.

Made by Aditya Narang.

## Who can do what

| | Can |
|---|---|
| Anyone | See the manifesto, complaints, washrooms, notices, vending and gear counts |
| Verified resident | Also see names, rooms and phone numbers; file complaints, vote once per item, post listings, borrow gear |
| HSR | Also manage sports gear and HSR contacts |
| HRep | Everything, including access settings and the JSON export |

Residents sign in with a `@pilani.bits-pilani.ac.in` Google account, then enter their room and the join code once. The first join code is random: an HRep finds it under **Console → Access & export**. The Worker checks every permission; hidden buttons are only for convenience.

## Run it locally

```sh
npm install
cp .dev.vars.example .dev.vars   # fill in the Google client; add yourself to HREP_EMAILS to try the console
npm run db:local
npm run dev                      # http://localhost:8787
```

`npm run build` typechecks and builds.

## Deploy

Cloudflare builds every push and deploys `main` to https://ram-bhawan-accountability-portal.narangaditya.workers.dev. The D1 database and Google secrets are already set up on that account.

- After adding a file to `migrations/`, run `npm run db:remote` before merging. For branch previews, which use their own test database, run `npx wrangler d1 migrations apply DB --remote --preview`.
- Sign-in needs `https://ram-bhawan-accountability-portal.narangaditya.workers.dev/auth/callback` as an authorised redirect URI on the Google OAuth client.
- To change a key, run `npx wrangler secret put GOOGLE_CLIENT_ID` or `npx wrangler secret put GOOGLE_CLIENT_SECRET`.

This repository is public, so keys belong in `.dev.vars` (gitignored) or Worker secrets, never in `wrangler.jsonc`.

## Layout

- `worker/`: `auth.ts` (Google sign-in, sessions, roles), `api.ts` (writes), `ledger.ts` (what each viewer can read)
- `shared/`: types, allowed options, and the room-number parser used by both sides
- `src/`: the page, with one file per tab in `src/views/`
- `migrations/`: D1 schema and the manifesto text
