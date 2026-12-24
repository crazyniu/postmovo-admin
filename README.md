# PostMovo Admin

The operator console of PostMovo, live at https://1.shopkivoo.com. Private.

It is a project of its own: its own sign-in, its own server code and its own data. It imports
nothing from the PostMovo app and calls none of its APIs. The two meet only in the business
database, where the console has an account that reads a fixed list of columns.

| Page         | What it is for                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview     | Customers, trials, who pays and revenue; where people come from, how they sign up, where they pay; posts, channels and what needs attention |
| Customers    | Find a customer by plan, sign-up or source; change a plan, give a trial, disable or delete the account                                      |
| Billing      | Monthly revenue on the website and in the phones' stores, overdue payments, who stays after a trial                                         |
| Deliveries   | Delivery rate, posts by day and network, why posts failed, every post                                                                       |
| Channels     | How every network does, growth, channels whose sign-in ended                                                                                |
| System       | Uptime of the app, website, docs, jobs and database, and how the jobs run                                                                   |
| Activity     | What was done in this console, and every sign-in                                                                                            |
| Your sign-in | Passkeys, password, authenticator app, recovery codes, sessions                                                                             |

Everything a visitor can load says only "Admin": the page titles, the icon, the cookies, the entry in
an authenticator app and the scripts, which are public even before signing in. The product's name
stays in `src/lib/server`; `tests/lists.test.ts` checks the rest.

Settings of the app (platform apps, networks in review, limits) are Worker variables of the app
and are not shown here.

## How it works

- SvelteKit on a Cloudflare Worker. Pages are rendered on the server; the browser never talks to
  the database.
- `STORE` (D1, `migrations/`) holds what belongs to the console: admins, passkeys, recovery codes,
  sessions, failed tries, activity.
- `BUSINESS` (Hyperdrive) is the app's PostgreSQL. `db/console-role.sql` lists what its account
  may read: no password hashes, no tokens, no post texts, no messages. It can change four things:
  an organization's plan, whether an account is disabled, whether the app shall delete it, and
  whether a session is still valid. A page that needs another column needs a grant there first,
  applied with `scripts/grant-role.ts`.
- Disabling an account sets `users.disabled_at`; the app itself then refuses sign-in, API keys and
  posts. Nothing is deleted.
- Deleting an account sets `users.deletion_requested_at` and disables it. The app looks every
  minute, deletes the account with everything only it owns, and writes why into
  `users.deletion_refusal` when it cannot.
- Every five minutes `src/cron.ts` asks everything in `WATCHED`, the jobs and the database and
  keeps the answers for 30 days in `health` (D1). `scripts/add-schedule.ts` adds that handler to
  the Worker after the build, because SvelteKit's own only answers requests.
- Signing in takes a passkey, or the password and a second step. Changes to the sign-in ask again
  after 15 minutes and end every other session. Without a second step only "Your sign-in" opens.
- Where a customer comes from is in `user_sign_ups`. The app writes it once with the account: the
  surface (website, iPhone or Android app), the sign-in, and the site or campaign. Accounts older
  than 24 December 2026 have no source and show "Not recorded". The phones' stores do not say what
  led to them, so a sign-up in an app counts for its store.
- An organization has one plan, whichever store sold it (`organization_plans.subscription_store`).
  The console cannot change a plan somebody pays for.
- `src/lib/plans.ts` repeats the app's packages. Change both when one changes.
- `FREE_PLAN_ENDS` in `wrangler.jsonc` is the moment from which new accounts have no Free plan. Set
  it on the day the app gets `POSTMOVO_FREE_PLAN_ENDS`, to the same moment.

## Work on it

```sh
bun install
export CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_BUSINESS=postgres://…/console_local
LOCAL_DATABASE_URL=$CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_BUSINESS \
  bun scripts/local-data.ts                    # made-up customers, FEW=1 for three; local databases only
bunx wrangler d1 migrations apply STORE --local
ADMIN_EMAIL=me@example.com ADMIN_PASSWORD=… bun scripts/first-admin.ts --local
bun run dev                                  # http://localhost:4330
bun run check && bun run test && bun run format
```

## Deploy

`bun run deploy` checks, tests, builds and uploads. The deploy token covers postmovo.com only, so
wrangler ends with an error about the route; the route already exists and the upload is live.
Apply new files in `migrations/` to the live database first.

Secrets: `CONSOLE_KEY` (32 random bytes in base64; it seals the authenticator secrets, so losing
it means setting those up again). `FIRST_ADMIN` is only for an empty console, see
`scripts/first-admin.ts`; delete it after the first sign-in.
