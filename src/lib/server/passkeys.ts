import {
	generateAuthenticationOptions,
	generateRegistrationOptions,
	verifyAuthenticationResponse,
	verifyRegistrationResponse,
	type AuthenticationResponseJSON,
	type AuthenticatorTransport,
	type RegistrationResponseJSON
} from '@simplewebauthn/server';
import { env } from 'cloudflare:workers';
import type { Cookies } from '@sveltejs/kit';
import { fromBase64, toBase64Url, utf8 } from './bytes.ts';
import { beginCeremony, endCeremony, readCeremony } from './ceremony.ts';
import type { Admin } from './session.ts';

interface PasskeyRow {
	id: string;
	admin_id: string;
	public_key: string;
	counter: number;
	transports: string;
}

/** Offers every passkey this browser has for the console; nobody has to type an email. */
export async function passkeySignInOptions(cookies: Cookies, url: URL) {
	const options = await generateAuthenticationOptions({
		rpID: url.hostname,
		userVerification: 'required'
	});
	await beginCeremony(cookies, 'passkey-sign-in', { challenge: options.challenge });
	return options;
}

/** The admin the passkey belongs to, or nothing when it does not check out. */
export async function verifyPasskeySignIn(
	cookies: Cookies,
	url: URL,
	answer: unknown
): Promise<string | null> {
	const response = answer as AuthenticationResponseJSON | null;
	const ceremony = await readCeremony(cookies, 'passkey-sign-in');
	if (!ceremony || typeof response?.id !== 'string') return null;
	const row = await env.STORE.prepare(
		'select id, admin_id, public_key, counter, transports from passkey where id = ?1'
	)
		.bind(response.id)
		.first<PasskeyRow>();
	if (!row) return null;
	const result = await verifyAuthenticationResponse({
		response,
		expectedChallenge: ceremony.challenge,
		expectedOrigin: url.origin,
		expectedRPID: url.hostname,
		requireUserVerification: true,
		credential: {
			id: row.id,
			publicKey: fromBase64(row.public_key),
			counter: row.counter,
			transports: JSON.parse(row.transports) as AuthenticatorTransport[]
		}
	}).catch(() => null);
	if (!result?.verified) return null;
	await endCeremony(cookies, 'passkey-sign-in');
	await env.STORE.prepare('update passkey set counter = ?1, last_used_at = ?2 where id = ?3')
		.bind(result.authenticationInfo.newCounter, Date.now(), row.id)
		.run();
	return row.admin_id;
}

export async function newPasskeyOptions(cookies: Cookies, url: URL, admin: Admin) {
	const { results } = await env.STORE.prepare(
		'select id, transports from passkey where admin_id = ?1'
	)
		.bind(admin.id)
		.all<{ id: string; transports: string }>();
	const options = await generateRegistrationOptions({
		rpName: 'PostMovo Admin',
		rpID: url.hostname,
		userID: utf8(admin.id),
		userName: admin.email,
		userDisplayName: admin.name || admin.email,
		attestationType: 'none',
		excludeCredentials: results.map((row) => ({
			id: row.id,
			transports: JSON.parse(row.transports) as AuthenticatorTransport[]
		})),
		authenticatorSelection: { residentKey: 'required', userVerification: 'required' }
	});
	await beginCeremony(cookies, 'passkey-new', {
		adminId: admin.id,
		challenge: options.challenge
	});
	return options;
}

export async function saveNewPasskey(
	cookies: Cookies,
	url: URL,
	admin: Admin,
	name: string,
	answer: unknown
): Promise<boolean> {
	const ceremony = await readCeremony(cookies, 'passkey-new');
	if (!ceremony || ceremony.adminId !== admin.id) return false;
	const result = await verifyRegistrationResponse({
		response: answer as RegistrationResponseJSON,
		expectedChallenge: ceremony.challenge,
		expectedOrigin: url.origin,
		expectedRPID: url.hostname,
		requireUserVerification: true
	}).catch(() => null);
	if (!result?.verified) return false;
	await endCeremony(cookies, 'passkey-new');
	const { credential } = result.registrationInfo;
	await env.STORE.prepare(
		`insert into passkey (id, admin_id, name, public_key, counter, transports, created_at)
		 values (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
	)
		.bind(
			credential.id,
			admin.id,
			name,
			toBase64Url(credential.publicKey),
			credential.counter,
			JSON.stringify(credential.transports ?? []),
			Date.now()
		)
		.run();
	return true;
}
