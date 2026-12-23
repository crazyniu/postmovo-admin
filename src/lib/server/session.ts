import type { Cookies } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { randomToken, sha256, toHex } from './bytes.ts';

const HOUR = 3_600_000;
/** A session ends a day after its last use, and a week after its start at the latest. */
const IDLE = 24 * HOUR;
const LONGEST = 7 * 24 * HOUR;
/** Security changes ask who you are again after this long. */
const CONFIRMED_FOR = 15 * 60_000;
const COOKIE = '__Host-session';

export interface Admin {
	id: string;
	email: string;
	name: string;
	hasAuthenticator: boolean;
	passkeys: number;
}

export interface Session {
	id: string;
	confirmedAt: number;
}

export interface Visitor {
	ip: string;
	country: string;
	userAgent: string;
}

export function visitorOf(event: { request: Request; getClientAddress(): string }): Visitor {
	return {
		ip: event.getClientAddress(),
		country: event.request.headers.get('CF-IPCountry') ?? '',
		userAgent: (event.request.headers.get('User-Agent') ?? '').slice(0, 300)
	};
}

export const cookieOptions = {
	path: '/',
	httpOnly: true,
	secure: true,
	sameSite: 'lax'
} as const;

export const hashToken = async (token: string): Promise<string> => toHex(await sha256(token));

export async function startSession(
	cookies: Cookies,
	adminId: string,
	visitor: Visitor
): Promise<void> {
	const token = randomToken();
	const now = Date.now();
	await env.STORE.batch([
		env.STORE.prepare('delete from session where expires_at < ?1 or last_seen_at < ?2').bind(
			now,
			now - IDLE
		),
		env.STORE.prepare(
			`insert into session (id, admin_id, created_at, last_seen_at, expires_at, confirmed_at, user_agent, ip, country)
			 values (?1, ?2, ?3, ?3, ?4, ?3, ?5, ?6, ?7)`
		).bind(
			await hashToken(token),
			adminId,
			now,
			now + LONGEST,
			visitor.userAgent,
			visitor.ip,
			visitor.country
		)
	]);
	cookies.set(COOKIE, token, { ...cookieOptions, maxAge: LONGEST / 1000 });
}

interface SessionRow {
	id: string;
	last_seen_at: number;
	confirmed_at: number;
	admin_id: string;
	email: string;
	name: string;
	has_authenticator: number;
	passkeys: number;
}

export async function readSession(
	cookies: Cookies
): Promise<{ admin: Admin; session: Session } | null> {
	const token = cookies.get(COOKIE);
	if (!token) return null;
	const now = Date.now();
	const row = await env.STORE.prepare(
		`select s.id, s.last_seen_at, s.confirmed_at, a.id as admin_id, a.email, a.name,
		        a.totp_secret is not null as has_authenticator,
		        (select count(*) from passkey p where p.admin_id = a.id) as passkeys
		 from session s join admin a on a.id = s.admin_id
		 where s.id = ?1 and s.expires_at > ?2 and s.last_seen_at > ?3`
	)
		.bind(await hashToken(token), now, now - IDLE)
		.first<SessionRow>();
	if (!row) {
		cookies.delete(COOKIE, cookieOptions);
		return null;
	}
	if (now - row.last_seen_at > 5 * 60_000) {
		await env.STORE.prepare('update session set last_seen_at = ?1 where id = ?2')
			.bind(now, row.id)
			.run();
	}
	return {
		admin: {
			id: row.admin_id,
			email: row.email,
			name: row.name,
			hasAuthenticator: row.has_authenticator === 1,
			passkeys: row.passkeys
		},
		session: { id: row.id, confirmedAt: row.confirmed_at }
	};
}

export async function endSession(cookies: Cookies, session: Session): Promise<void> {
	await env.STORE.prepare('delete from session where id = ?1').bind(session.id).run();
	cookies.delete(COOKIE, cookieOptions);
}

/** Ends every session but this one: after a change to how the admin signs in. */
export async function endOtherSessions(adminId: string, session: Session): Promise<void> {
	await env.STORE.prepare('delete from session where admin_id = ?1 and id <> ?2')
		.bind(adminId, session.id)
		.run();
}

export const isConfirmed = (session: Session): boolean =>
	Date.now() - session.confirmedAt < CONFIRMED_FOR;

export async function confirmSession(session: Session): Promise<void> {
	session.confirmedAt = Date.now();
	await env.STORE.prepare('update session set confirmed_at = ?1 where id = ?2')
		.bind(session.confirmedAt, session.id)
		.run();
}
