import type { Cookies } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { randomToken } from './bytes.ts';
import { cookieOptions, hashToken } from './session.ts';

/** Something that has begun in this browser and must be finished in it within ten minutes. */
export type CeremonyKind = 'second-step' | 'passkey-sign-in' | 'passkey-new' | 'authenticator-new';

export interface Ceremony {
	id: string;
	adminId: string | null;
	challenge: string;
}

const LIFETIME = 10 * 60_000;
const MAX_TRIES = 6;
const cookieName = (kind: CeremonyKind) => `__Host-postmovo-${kind}`;

export async function beginCeremony(
	cookies: Cookies,
	kind: CeremonyKind,
	data: { adminId?: string; challenge?: string }
): Promise<void> {
	const token = randomToken();
	const now = Date.now();
	await env.STORE.batch([
		env.STORE.prepare('delete from ceremony where expires_at < ?1').bind(now),
		env.STORE.prepare(
			'insert into ceremony (id, kind, admin_id, challenge, expires_at) values (?1, ?2, ?3, ?4, ?5)'
		).bind(await hashToken(token), kind, data.adminId ?? null, data.challenge ?? '', now + LIFETIME)
	]);
	cookies.set(cookieName(kind), token, { ...cookieOptions, maxAge: LIFETIME / 1000 });
}

/** Reads what this browser began. Every read counts as a try, so a code cannot be guessed. */
export async function readCeremony(cookies: Cookies, kind: CeremonyKind): Promise<Ceremony | null> {
	const token = cookies.get(cookieName(kind));
	if (!token) return null;
	const row = await env.STORE.prepare(
		`update ceremony set tries = tries + 1
		 where id = ?1 and kind = ?2 and expires_at > ?3 and tries < ?4
		 returning id, admin_id, challenge`
	)
		.bind(await hashToken(token), kind, Date.now(), MAX_TRIES)
		.first<{ id: string; admin_id: string | null; challenge: string }>();
	if (!row) {
		cookies.delete(cookieName(kind), cookieOptions);
		return null;
	}
	return { id: row.id, adminId: row.admin_id, challenge: row.challenge };
}

export const hasCeremony = (cookies: Cookies, kind: CeremonyKind): boolean =>
	Boolean(cookies.get(cookieName(kind)));

export async function endCeremony(cookies: Cookies, kind: CeremonyKind): Promise<void> {
	const token = cookies.get(cookieName(kind));
	if (!token) return;
	await env.STORE.prepare('delete from ceremony where id = ?1')
		.bind(await hashToken(token))
		.run();
	cookies.delete(cookieName(kind), cookieOptions);
}
