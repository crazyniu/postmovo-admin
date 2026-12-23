import { env } from 'cloudflare:workers';
import type { ConsoleEntry } from '#lib/ui/event.svelte';
import { newRecoveryCodes, recoveryHash, showRecoveryCode } from './recovery.ts';

export async function hasPasskeys(adminId: string): Promise<boolean> {
	return Boolean(
		await env.STORE.prepare('select 1 from passkey where admin_id = ?1 limit 1')
			.bind(adminId)
			.first()
	);
}

export async function loadAccount(adminId: string) {
	const [passkeys, sessions, codes, signIns] = await env.STORE.batch([
		env.STORE.prepare(
			'select id, name, created_at, last_used_at from passkey where admin_id = ?1 order by created_at'
		).bind(adminId),
		env.STORE.prepare(
			`select id, user_agent, ip, country, created_at, last_seen_at from session
			 where admin_id = ?1 and expires_at > ?2 order by last_seen_at desc`
		).bind(adminId, Date.now()),
		env.STORE.prepare(
			'select count(*) as n from recovery_code where admin_id = ?1 and used_at is null'
		).bind(adminId),
		env.STORE.prepare(
			`select id, at, admin_email, action, target, target_id, detail, ip, country from event
			 where admin_id = ?1 and action in ('signed-in', 'sign-in-refused') order by id desc limit 5`
		).bind(adminId)
	]);
	return {
		passkeys: passkeys!.results as {
			id: string;
			name: string;
			created_at: number;
			last_used_at: number | null;
		}[],
		sessions: sessions!.results as {
			id: string;
			user_agent: string;
			ip: string;
			country: string;
			created_at: number;
			last_seen_at: number;
		}[],
		signIns: signIns!.results as unknown as ConsoleEntry[],
		recoveryCodes: (codes!.results[0] as { n: number }).n
	};
}

/** Replaces every recovery code and returns the new ones, which are shown only this once. */
export async function replaceRecoveryCodes(adminId: string): Promise<string[]> {
	const codes = newRecoveryCodes();
	const hashes = await Promise.all(codes.map(recoveryHash));
	await env.STORE.batch([
		env.STORE.prepare('delete from recovery_code where admin_id = ?1').bind(adminId),
		...hashes.map((hash) =>
			env.STORE.prepare('insert into recovery_code (hash, admin_id) values (?1, ?2)').bind(
				hash,
				adminId
			)
		)
	]);
	return codes.map(showRecoveryCode);
}
