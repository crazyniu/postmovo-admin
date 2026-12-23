import { redirect } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';

export function load({ locals }) {
	if (!locals.admin) redirect(303, '/login');
	return { admin: locals.admin, timeZone: env.TIME_ZONE };
}
