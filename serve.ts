// Serves the built console and forwards API and media requests to the PostMovo
// server unchanged, Host included, so the server's same-origin session check
// sees one origin: the admin host. Run behind a Cloudflare Tunnel on a host
// protected by Cloudflare Access.
//
//   POSTMOVO_ADMIN_PORT=18090 POSTMOVO_ADMIN_BACKEND=http://127.0.0.1:18080 bun serve.ts

import { join, normalize } from 'node:path';

const port = Number(process.env.POSTMOVO_ADMIN_PORT ?? 18090);
const hostname = process.env.POSTMOVO_ADMIN_HOST ?? '127.0.0.1';
const backend = new URL(process.env.POSTMOVO_ADMIN_BACKEND ?? 'http://127.0.0.1:18080');
const root = join(import.meta.dir, 'build');
const forwarded = /^\/(api\/|media\/[^/]+|avatars\/[^/]+)/;

async function proxy(request: Request, url: URL, peer: string | undefined) {
	const target = new URL(url.pathname + url.search, backend);
	const headers = new Headers(request.headers);
	headers.set('host', url.host);
	headers.set('x-postmovo-console-origin', url.origin);
	if (!headers.has('x-forwarded-proto')) headers.set('x-forwarded-proto', url.protocol.slice(0, -1));
	if (peer && !headers.has('x-forwarded-for')) headers.set('x-forwarded-for', peer);
	const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
	return fetch(target, {
		method: request.method,
		headers,
		body: hasBody ? request.body : undefined,
		redirect: 'manual',
		// Pass compressed bodies through untouched; the browser decodes them.
		decompress: false,
		// @ts-expect-error Bun-specific fetch options: stream the request body, keep encodings.
		duplex: 'half'
	});
}

async function asset(pathname: string) {
	const path = normalize(join(root, decodeURIComponent(pathname)));
	if (path.startsWith(root + '/')) {
		const file = Bun.file(path);
		if (await file.exists()) {
			const immutable = pathname.startsWith('/_app/immutable/');
			return new Response(file, {
				headers: { 'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache' }
			});
		}
	}
	return new Response(Bun.file(join(root, 'index.html')), {
		headers: { 'cache-control': 'no-cache', 'content-type': 'text/html; charset=utf-8' }
	});
}

const server = Bun.serve({
	port,
	hostname,
	idleTimeout: 120,
	async fetch(request, srv) {
		const url = new URL(request.url);
		const response = forwarded.test(url.pathname)
			? await proxy(request, url, srv.requestIP(request)?.address)
			: await asset(url.pathname);
		response.headers.set('x-robots-tag', 'noindex, nofollow');
		response.headers.set('x-frame-options', 'DENY');
		response.headers.set('referrer-policy', 'same-origin');
		return response;
	}
});

console.log(`PostMovo admin on http://${server.hostname}:${server.port} → ${backend.origin}`);
