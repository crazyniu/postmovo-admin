import { json } from '@sveltejs/kit';
import { mayTry } from '#lib/server/attempts.ts';
import { passkeySignInOptions, verifyPasskeySignIn } from '#lib/server/passkeys.ts';
import { confirmSession } from '#lib/server/session.ts';

/** Proves with a passkey that the signed-in person is still the one at the keyboard. */
export async function GET({ cookies, url }) {
	return json(await passkeySignInOptions(cookies, url));
}

export async function POST({ cookies, url, request, locals }) {
	const { admin, session } = locals;
	if (!admin || !session) return json({ error: 'Sign in again.' }, { status: 401 });
	if (!(await mayTry(`confirm:${admin.id}`, 10))) {
		return json({ error: 'Too many tries. Wait 15 minutes.' }, { status: 429 });
	}
	const response = await request.json().catch(() => null);
	if ((await verifyPasskeySignIn(cookies, url, response)) !== admin.id) {
		return json({ error: 'This passkey does not belong to you.' }, { status: 400 });
	}
	await confirmSession(session);
	return json({ confirmed: true });
}
