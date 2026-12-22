# RateMyFit

Post. Swipe. Rate. Repeat.

Next.js 16, Tailwind 4, Motion and Supabase (Postgres, Auth, Storage).

## Run it on your computer

No accounts or Docker needed. Use two terminals:

```
npm run backend
```

```
npm run dev
```

Open http://localhost:3000. Sample logins, all with the password `ratemyfit-demo`:

| Email | What it shows |
| --- | --- |
| `demo@ratemyfit.test` | A member with a score |
| `mod@ratemyfit.test` | A moderator, with the queue at `/mod` |

`npm run backend` is a small local stand-in for Supabase. It runs the real migrations on an in-process Postgres and fills it with drawn sample people. `npm run backend:reset` starts it afresh. Nothing in `scripts/` runs in production.

## Tests

```
npm run build:local
```

```
npm test
```

`tests/db.test.mjs` checks the database rules directly. `tests/app.spec.ts` clicks through the production build in Chrome.

## Connect a real Supabase project

1. Run the two files in `supabase/migrations` against the project, in order.
2. Copy `.env.example` to `.env.local` and fill it in.
3. In Authentication, keep email confirmation on, set the Site URL, and add `<site>/auth/confirm` to the redirect URLs. Supabase's built-in email is heavily limited, so add an SMTP provider before launch.
4. Sign up, then make yourself a moderator: `update private.accounts set is_moderator = true where user_id = '<your id>';`

New photos stay private until a moderator approves them at `/mod`.

## How it fits together

- **The browser never talks to Supabase.** Pages and `/api` routes do, so there are no keys and no Supabase code in the client.
- **All writes go through database functions** (`..._functions.sql`). Signed-in users can't write to any table, and signed-out callers have no access at all.
- **Scores are calculated by a trigger**, never sent by a client. A score appears after 5 ratings and then moves every 3, so a single vote can't be worked out. Both numbers, and every rate limit, are in `private.settings`.
- **Photos live in a private bucket** and are served by `/photo/[id]/[width]`, which checks they are approved and visible. Uploads are decoded and re-encoded, which strips location data.
- **Colour only ever means a score.** The interface is otherwise monochrome. Score colours and letter shapes are in `src/lib/score.ts`, and the rest of the design tokens are in `src/app/globals.css`.
- **Leaderboards are not in this release.** `private.leaderboard()` is the query they would need, and is not exposed.
