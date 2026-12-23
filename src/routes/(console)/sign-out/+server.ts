import { redirect } from '@sveltejs/kit';
import { record } from '#lib/server/events.ts';
import { endSession, visitorOf } from '#lib/server/session.ts';

export async function POST(event) {
	const { admin, session } = event.locals;
	if (admin && session) {
		await endSession(event.cookies, session);
		await record(admin, visitorOf(event), { action: 'signed-out' });
	}
	redirect(303, '/login');
}
