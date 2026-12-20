# PostMovo admin console

Private. The operator console for PostMovo: users, platform apps, instance
settings, audit log, backups. Product decisions: `postmovo-internal`
`prd/13-surfaces-editions-admin.md`.

It is a static SvelteKit app that renders the web app's existing admin
components (`@openpost/web/lib/*`) and calls the PostMovo server's
`/api/v1/admin/*` API. It has no install of its own: check it out inside a
PostMovo checkout, which ignores this folder through `.git/info/exclude`.

```sh
cd <postmovo checkout>
git clone https://github.com/crazyniu/postmovo-admin.git admin
echo /admin/ >> .git/info/exclude
bun install                                   # the checkout's dependencies
bun run --cwd apps/web generate:i18n          # messages the components use
cd admin
bun run dev      # http://127.0.0.1:4330, proxies to POSTMOVO_ADMIN_BACKEND (default 127.0.0.1:18080)
bun run check
bun run build    # static site in build/
bun serve.ts     # serves build/ and forwards /api, /media, /avatars on POSTMOVO_ADMIN_PORT (18090)
```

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
