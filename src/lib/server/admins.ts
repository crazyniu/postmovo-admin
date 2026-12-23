import { env } from 'cloudflare:workers';
import { checkPassword } from './password.ts';
import { recoveryHash } from './recovery.ts';
import { matchTotp, unseal } from './totp.ts';

export interface AdminRow {
	id: string;
	email: string;
	name: string;
	password_hash: string;
	totp_secret: string | null;
	totp_last_step: number;
}

const COLUMNS = 'id, email, name, password_hash, totp_secret, totp_last_step';

export const adminById = (id: string): Promise<AdminRow | null> =>
	env.STORE.prepare(`select ${COLUMNS} from admin where id = ?1`).bind(id).first<AdminRow>();

/** The admin with this email and password. An unknown email takes as long as a wrong password. */
export async function adminByPassword(email: string, password: string): Promise<AdminRow | null> {
	const row = await env.STORE.prepare(`select ${COLUMNS} from admin where email = ?1`)
		.bind(email)
		.first<AdminRow>();
	return (await checkPassword(password, row?.password_hash)) ? row : null;
}

/** Whether the text is the authenticator's code or an unused recovery code. Either works once. */
export async function useCode(
	admin: AdminRow,
	text: string
): Promise<'authenticator' | 'recovery' | null> {
	const code = text.replace(/\s/g, '');
	if (/^\d{6}$/.test(code)) {
		if (!admin.totp_secret) return null;
		const secret = await unseal(admin.totp_secret, env.CONSOLE_KEY);
		const step = await matchTotp(secret, code, admin.totp_last_step);
		if (!step) return null;
		const used = await env.STORE.prepare(
			'update admin set totp_last_step = ?1 where id = ?2 and totp_last_step < ?1'
		)
			.bind(step, admin.id)
			.run();
		return used.meta.changes === 1 ? 'authenticator' : null;
	}
	const hash = await recoveryHash(text);
	if (!hash) return null;
	const used = await env.STORE.prepare(
		'update recovery_code set used_at = ?1 where hash = ?2 and admin_id = ?3 and used_at is null'
	)
		.bind(Date.now(), hash, admin.id)
		.run();
	return used.meta.changes === 1 ? 'recovery' : null;
}

interface FirstAdmin {
	id: string;
	email: string;
	name: string;
	password_hash: string;
	/** Already sealed with CONSOLE_KEY. */
	totp_secret: string | null;
	recovery_hashes: string[];
	passkeys: {
		id: string;
		name: string;
		public_key: string;
		counter: number;
		transports: string[];
	}[];
}

/** Takes the first admin from the Worker secret while the console has none. */
export async function ensureFirstAdmin(): Promise<void> {
	if (!env.FIRST_ADMIN) return;
	const existing = await env.STORE.prepare('select 1 from admin limit 1').first();
	if (existing) return;
	const first = JSON.parse(env.FIRST_ADMIN) as FirstAdmin;
	const now = Date.now();
	await env.STORE.batch([
		env.STORE.prepare(
			`insert into admin (id, email, name, password_hash, totp_secret, created_at, updated_at)
			 values (?1, ?2, ?3, ?4, ?5, ?6, ?6)`
		).bind(first.id, first.email, first.name, first.password_hash, first.totp_secret, now),
		...first.recovery_hashes.map((hash) =>
			env.STORE.prepare('insert into recovery_code (hash, admin_id) values (?1, ?2)').bind(
				hash,
				first.id
			)
		),
		...first.passkeys.map((key) =>
			env.STORE.prepare(
				`insert into passkey (id, admin_id, name, public_key, counter, transports, created_at)
				 values (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
			).bind(
				key.id,
				first.id,
				key.name,
				key.public_key,
				key.counter,
				JSON.stringify(key.transports),
				now
			)
		)
	]);
}
