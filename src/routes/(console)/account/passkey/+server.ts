import { json } from '@sveltejs/kit';
import { record } from '#lib/server/events.ts';
import { newPasskeyOptions, saveNewPasskey } from '#lib/server/passkeys.ts';
import { endOtherSessions, isConfirmed, visitorOf } from '#lib/server/session.ts';

const notConfirmed = () => json({ error: 'Confirm who you are first.' }, { status: 403 });

export async function GET({ cookies, url, locals }) {
	if (!locals.admin || !locals.session || !isConfirmed(locals.session)) return notConfirmed();
	return json(await newPasskeyOptions(cookies, url, locals.admin));
}

export async function POST(event) {
	const { cookies, url, request, locals } = event;
	if (!locals.admin || !locals.session || !isConfirmed(locals.session)) return notConfirmed();
	const body = (await request.json().catch(() => null)) as {
		name?: unknown;
		response?: unknown;
	} | null;
	const name =
		String(body?.name ?? '')
			.trim()
			.slice(0, 60) || 'Passkey';
	if (!(await saveNewPasskey(cookies, url, locals.admin, name, body?.response))) {
		return json({ error: 'The passkey could not be checked. Try again.' }, { status: 400 });
	}
	// One that began with the password alone must not outlive the second step.
	await endOtherSessions(locals.admin.id, locals.session);
	await record(locals.admin, visitorOf(event), { action: 'passkey-added', detail: name });
	return json({ saved: true });
}
