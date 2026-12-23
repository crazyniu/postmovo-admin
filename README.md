# PostMovo admin console

Private. The operator console for PostMovo: users, platform apps, instance
settings, audit log, backups. Product decisions: `postmovo-internal`
`prd/13-surfaces-editions-admin.md`.

It is a static SvelteKit app that renders the web app's existing admin
components (`@openpost/web/lib/*`) and calls the PostMovo server's
`/api/v1/admin/*` API. It has no install of its own: it lives inside a PostMovo checkout and
resolves everything from it. The live console uses a worktree kept on the
trunk (`dev/postmovo-brand`), so it only ever builds merged code, never
another branch's work in progress. The checkout ignores this folder through
`.git/info/exclude`.

```sh
# once: a trunk worktree with its own install
git -C <postmovo checkout> worktree add --detach ~/orca/workspaces/postmovo/admin-host origin/dev/postmovo-brand
cd ~/orca/workspaces/postmovo/admin-host
bun install --frozen-lockfile
bun run --cwd apps/web generate:i18n          # messages the components use
bun run --cwd apps/web sync                   # writes apps/web/node_modules/$app/tsconfig.json
git clone https://github.com/crazyniu/postmovo-admin.git admin

# update to the latest trunk and rebuild (serve.ts picks up the new build)
git fetch origin && git checkout --detach origin/dev/postmovo-brand
bun install --frozen-lockfile && bun run --cwd apps/web generate:i18n
cd admin && git pull && bun run check && bun run build
```

`bun run dev` serves on http://127.0.0.1:4330 and proxies to
`POSTMOVO_ADMIN_BACKEND` (default 127.0.0.1:18080). `bun serve.ts` does the
same for a finished build; both are for local work only.

## Deployment

The live console is the Cloudflare Worker `postmovo-admin` at
https://1.shopkivoo.com:

```sh
bun run check && bun run build && bun test worker.test.js
CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… \
  ../deploy/cloudflare/app/node_modules/.bin/wrangler deploy
```

- `worker.js` serves `build/` and hands /api, /media and /avatars to the app
  Worker `postmovo-app` through a service binding, under the app's own host:
  the server takes any other host for a short link domain. Sign in with the
  instance admin account; customer accounts are refused and signed out.
- Signing in takes a passkey, or the password and a second step (authenticator
  app, passkey or recovery code). An admin without a second step sees only the
  Security page: the server refuses the admin API until one is set up. The app
  Worker's secret `POSTMOVO_ADMIN_CONSOLE_ORIGIN` holds this console's address;
  without it the server neither accepts passkeys here nor asks for two steps.
- The deploy token covers postmovo.com only, so `wrangler deploy` uploads the
  code and then reports an error for the route. The route
  `1.shopkivoo.com/*` already exists; the upload is live.
- A rule on postmovo.com blocks `/api/v1/admin/` on app.postmovo.com, so the
  admin API is reachable only through this console.
- Impersonation links open the customer app (the server's frontend URL).
