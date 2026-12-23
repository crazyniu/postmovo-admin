import { redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { readSession } from '#lib/server/session.ts';

/** Open without signing in. Every other address needs a session. */
const OPEN = new Set(['/login', '/login/passkey']);

export const handle: Handle = async ({ event, resolve }) => {
	const { url } = event;
	const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
	if (url.protocol === 'http:' && !local) {
		return Response.redirect(url.href.replace('http:', 'https:'), 301);
	}

	const current = await readSession(event.cookies);
	event.locals.admin = current?.admin ?? null;
	event.locals.session = current?.session ?? null;

	if (!current && !OPEN.has(url.pathname)) {
		const next = event.request.method === 'GET' ? url.pathname + url.search : '/';
		redirect(303, next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`);
	}
	// Without a second step the console opens only the page that sets one up.
	if (current && !current.admin.hasAuthenticator && current.admin.passkeys === 0) {
		if (!url.pathname.startsWith('/account') && !OPEN.has(url.pathname)) redirect(303, '/account');
	}

	const response = await resolve(event);
	response.headers.set('X-Robots-Tag', 'noindex, nofollow');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'same-origin');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Cache-Control', 'no-store');
	if (!local) response.headers.set('Strict-Transport-Security', 'max-age=31536000');
	return response;
};

export const handleError: HandleServerError = ({ kind, error }) => {
	// Errors the pages raise on purpose already say what a person needs to know.
	if (kind === 'app') return;
	if (kind === 'framework' && error.status === 404) return { message: 'This page does not exist.' };
	const id = crypto.randomUUID().slice(0, 8);
	console.error(id, error);
	return { message: 'The page could not be loaded.', id };
};
