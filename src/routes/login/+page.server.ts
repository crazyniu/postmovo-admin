import { fail, redirect, type Actions } from '@sveltejs/kit';
import { hasPasskeys } from '#lib/server/account.ts';
import { adminById, adminByPassword, ensureFirstAdmin, useCode } from '#lib/server/admins.ts';
import { forgetTries, mayTry } from '#lib/server/attempts.ts';
import { beginCeremony, endCeremony, hasCeremony, readCeremony } from '#lib/server/ceremony.ts';
import { record } from '#lib/server/events.ts';
import { startSession, visitorOf } from '#lib/server/session.ts';
import { afterSignIn } from '#lib/server/next.ts';

export async function load({ locals, url, cookies }) {
	if (locals.admin) redirect(303, afterSignIn(url));
	return { step: hasCeremony(cookies, 'second-step') ? ('code' as const) : ('start' as const) };
}

const TOO_MANY = 'Too many tries. Wait 15 minutes, then sign in again.';

export const actions: Actions = {
	password: async (event) => {
		const form = await event.request.formData();
		const email = String(form.get('email') ?? '')
			.trim()
			.toLowerCase();
		const password = String(form.get('password') ?? '');
		const visitor = visitorOf(event);
		if (!email || !password) return fail(400, { email, error: 'Enter your email and password.' });
		const [fromHere, forEmail] = await Promise.all([
			mayTry(`password-ip:${visitor.ip}`, 10),
			mayTry(`password-email:${email}`, 10)
		]);
		if (!fromHere || !forEmail) return fail(429, { email, error: TOO_MANY });

		await ensureFirstAdmin();
		const admin = await adminByPassword(email, password);
		if (!admin) {
			await record(null, visitor, { action: 'sign-in-refused', detail: 'Wrong email or password' });
			return fail(400, { email, error: 'The email or password is wrong.' });
		}
		await forgetTries(`password-email:${email}`);
		if (!admin.totp_secret) {
			// With a passkey as the only second step, the password alone opens nothing.
			if (await hasPasskeys(admin.id)) {
				return fail(400, { email, error: 'Sign in with your passkey.' });
			}
			await startSession(event.cookies, admin.id, visitor);
			await record(admin, visitor, { action: 'signed-in', detail: 'Password' });
			redirect(303, '/account');
		}
		await beginCeremony(event.cookies, 'second-step', { adminId: admin.id });
		return { step: 'code' as const };
	},

	code: async (event) => {
		const form = await event.request.formData();
		const visitor = visitorOf(event);
		const ceremony = await readCeremony(event.cookies, 'second-step');
		if (!ceremony?.adminId) {
			return fail(400, {
				step: 'start' as const,
				error: 'That took too long. Enter your password again.'
			});
		}
		if (!(await mayTry(`code:${ceremony.adminId}`, 10))) return fail(429, { error: TOO_MANY });
		const admin = await adminById(ceremony.adminId);
		const used = admin && (await useCode(admin, String(form.get('code') ?? '')));
		if (!admin || !used) {
			await record(admin, visitor, { action: 'sign-in-refused', detail: 'Wrong code' });
			return fail(400, { error: 'That code is wrong or was already used.' });
		}
		await endCeremony(event.cookies, 'second-step');
		await forgetTries(`code:${admin.id}`, `password-ip:${visitor.ip}`);
		await startSession(event.cookies, admin.id, visitor);
		await record(admin, visitor, {
			action: 'signed-in',
			detail: used === 'recovery' ? 'Password and recovery code' : 'Password and authenticator'
		});
		redirect(303, afterSignIn(event.url));
	},

	restart: async ({ cookies }) => {
		await endCeremony(cookies, 'second-step');
		redirect(303, '/login');
	}
};
