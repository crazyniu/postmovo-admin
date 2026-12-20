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
`POSTMOVO_ADMIN_BACKEND` (default 127.0.0.1:18080). `bun serve.ts` serves
`build/` and forwards /api, /media and /avatars on `POSTMOVO_ADMIN_PORT`
(18090); it runs in the Orca terminal `postmovo-admin`.

## Deployment

- Any host name works, even one unrelated to postmovo.com. `serve.ts` forwards
  API requests with the admin Host unchanged, so the server's same-origin
  session check passes without server changes. Sign in with the instance admin
  account; customer accounts are refused and signed out.
- Publish it through the Cloudflare Tunnel (ingress → `serve.ts`) and put the
  host behind Cloudflare Access, allowing only the owner.
- Block `/api/v1/admin/` on app.postmovo.com with a Cloudflare rule, so the
  admin API is reachable only through the admin host.
- Impersonation links open the customer app (the server's frontend URL).
