import { fail, type Actions, type RequestEvent } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { renderSVG } from 'uqr';
import { loadAccount, replaceRecoveryCodes } from '#lib/server/account.ts';
import { adminById, useCode } from '#lib/server/admins.ts';
import { forgetTries, mayTry } from '#lib/server/attempts.ts';
import { beginCeremony, endCeremony, readCeremony } from '#lib/server/ceremony.ts';
import { record } from '#lib/server/events.ts';
import { hashPassword, MIN_PASSWORD } from '#lib/server/password.ts';
import {
	confirmSession,
	endOtherSessions,
	isConfirmed,
	visitorOf,
	type Admin,
	type Session
} from '#lib/server/session.ts';
import { matchTotp, newTotpSecret, seal, totpAddress, unseal } from '#lib/server/totp.ts';

export async function load({ locals }) {
	const { admin, session } = locals as { admin: Admin; session: Session };
	const account = await loadAccount(admin.id);
	return {
		confirmed: isConfirmed(session),
		...account,
		sessions: account.sessions.map((row) => ({ ...row, current: row.id === session.id }))
	};
}

/** Runs a change only for someone who proved who they are in the last quarter of an hour. */
function whenConfirmed<Result>(
	change: (event: RequestEvent, admin: Admin, session: Session) => Promise<Result>
) {
	return async (event: RequestEvent) => {
		const { admin, session } = event.locals;
		if (!admin || !session || !isConfirmed(session)) {
			return fail(403, { error: 'Confirm who you are first.' });
		}
		return change(event, admin, session);
	};
}

export const actions: Actions = {
	confirm: async (event) => {
		const { admin, session } = event.locals;
		if (!admin || !session) return fail(401, { error: 'Sign in again.' });
		if (!(await mayTry(`confirm:${admin.id}`, 10))) {
			return fail(429, { confirmError: 'Too many tries. Wait 15 minutes.' });
		}
		const form = await event.request.formData();
		const row = await adminById(admin.id);
		if (!row || !(await useCode(row, String(form.get('code') ?? '')))) {
			return fail(400, { confirmError: 'That code is wrong or was already used.' });
		}
		await forgetTries(`confirm:${admin.id}`);
		await confirmSession(session);
		return { confirmed: true };
	},

	password: whenConfirmed(async (event, admin, session) => {
		const form = await event.request.formData();
		const password = String(form.get('password') ?? '');
		if (password.length < MIN_PASSWORD || password.length > 1000) {
			return fail(400, { error: `The password needs at least ${MIN_PASSWORD} characters.` });
		}
		await env.STORE.prepare('update admin set password_hash = ?1, updated_at = ?2 where id = ?3')
			.bind(await hashPassword(password), Date.now(), admin.id)
			.run();
		await endOtherSessions(admin.id, session);
		await record(admin, visitorOf(event), { action: 'password-changed' });
		return { done: 'Your password is changed. Other sessions are signed out.' };
	}),

	newAuthenticator: whenConfirmed(async (event, admin) => {
		const secret = newTotpSecret();
		await beginCeremony(event.cookies, 'authenticator-new', {
			adminId: admin.id,
			challenge: await seal(secret, env.CONSOLE_KEY)
		});
		return {
			authenticator: {
				secret: secret.match(/.{4}/g)!.join(' '),
				picture: renderSVG(totpAddress(secret, admin.email), { border: 2 })
			}
		};
	}),

	saveAuthenticator: whenConfirmed(async (event, admin, session) => {
		const form = await event.request.formData();
		const code = String(form.get('code') ?? '').replace(/\s/g, '');
		const ceremony = await readCeremony(event.cookies, 'authenticator-new');
		if (!ceremony || ceremony.adminId !== admin.id) {
			return fail(400, { error: 'That took too long. Start again to get a new QR code.' });
		}
		const step = await matchTotp(await unseal(ceremony.challenge, env.CONSOLE_KEY), code, 0);
		if (!step) {
			return fail(400, { codeError: 'That code does not match. Type the newest one.' });
		}
		await env.STORE.prepare(
			'update admin set totp_secret = ?1, totp_last_step = ?2, updated_at = ?3 where id = ?4'
		)
			.bind(ceremony.challenge, step, Date.now(), admin.id)
			.run();
		await endCeremony(event.cookies, 'authenticator-new');
		// One that began with the password alone must not outlive the second step.
		await endOtherSessions(admin.id, session);
		await record(admin, visitorOf(event), { action: 'authenticator-changed' });
		return {
			done: 'Your authenticator app is set up. Older entries stop working and other sessions are signed out.'
		};
	}),

	removePasskey: whenConfirmed(async (event, admin, session) => {
		const form = await event.request.formData();
		const removed = await env.STORE.prepare(
			`delete from passkey where id = ?1 and admin_id = ?2
			 and (exists (select 1 from admin where id = ?2 and totp_secret is not null)
			      or (select count(*) from passkey where admin_id = ?2) > 1)
			 returning name`
		)
			.bind(String(form.get('id') ?? ''), admin.id)
			.first<{ name: string }>();
		if (!removed) {
			const remaining = await env.STORE.prepare(
				'select 1 from passkey where id = ?1 and admin_id = ?2'
			)
				.bind(String(form.get('id') ?? ''), admin.id)
				.first();
			if (!remaining) return fail(404, { error: 'This passkey is already gone.' });
			return fail(400, { error: 'This is your only second step. Add another one first.' });
		}
		await endOtherSessions(admin.id, session);
		await record(admin, visitorOf(event), { action: 'passkey-removed', detail: removed.name });
		return { done: `The passkey ${removed.name} no longer opens this console.` };
	}),

	recoveryCodes: whenConfirmed(async (event, admin) => {
		const codes = await replaceRecoveryCodes(admin.id);
		await record(admin, visitorOf(event), { action: 'recovery-codes-replaced' });
		return { codes };
	}),

	endSessions: whenConfirmed(async (event, admin, session) => {
		await endOtherSessions(admin.id, session);
		await record(admin, visitorOf(event), { action: 'sessions-ended' });
		return { done: 'Every other session is signed out.' };
	})
};
