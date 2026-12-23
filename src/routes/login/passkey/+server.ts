import { json } from '@sveltejs/kit';
import { adminById, ensureFirstAdmin } from '#lib/server/admins.ts';
import { mayTry } from '#lib/server/attempts.ts';
import { endCeremony } from '#lib/server/ceremony.ts';
import { record } from '#lib/server/events.ts';
import { afterSignIn } from '#lib/server/next.ts';
import { passkeySignInOptions, verifyPasskeySignIn } from '#lib/server/passkeys.ts';
import { startSession, visitorOf } from '#lib/server/session.ts';

export async function GET({ cookies, url }) {
	await ensureFirstAdmin();
	return json(await passkeySignInOptions(cookies, url));
}

export async function POST(event) {
	const { cookies, url, request } = event;
	const visitor = visitorOf(event);
	if (!(await mayTry(`passkey:${visitor.ip}`, 20))) {
		return json({ error: 'Too many tries. Wait 15 minutes, then sign in again.' }, { status: 429 });
	}
	const response = await request.json().catch(() => null);
	const adminId = await verifyPasskeySignIn(cookies, url, response);
	const admin = adminId ? await adminById(adminId) : null;
	if (!admin) {
		await record(null, visitor, { action: 'sign-in-refused', detail: 'Unknown passkey' });
		return json({ error: 'This passkey does not belong to the console.' }, { status: 400 });
	}
	await endCeremony(cookies, 'second-step');
	await startSession(cookies, admin.id, visitor);
	await record(admin, visitor, { action: 'signed-in', detail: 'Passkey' });
	return json({ next: afterSignIn(url) });
}
