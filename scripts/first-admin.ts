/**
 * Makes the value of FIRST_ADMIN, from which an empty console takes its first admin:
 *   ADMIN_EMAIL=… ADMIN_PASSWORD=… bun scripts/first-admin.ts | wrangler secret put FIRST_ADMIN
 * With --local it writes .dev.vars for work on this computer instead. The first sign-in then asks
 * for a second step to be set up. Delete the secret after it.
 */
import { hashPassword } from '../src/lib/server/password.ts';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!email || !password || password.length < 12) {
	throw new Error('Set ADMIN_EMAIL, and ADMIN_PASSWORD with at least 12 characters.');
}
const admin = JSON.stringify({
	id: crypto.randomUUID(),
	email,
	name: '',
	password_hash: await hashPassword(password),
	totp_secret: null,
	recovery_hashes: [],
	passkeys: []
});
if (process.argv.includes('--local')) {
	const key = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64');
	await Bun.write(
		new URL('../.dev.vars', import.meta.url),
		`CONSOLE_KEY="${key}"\nFIRST_ADMIN='${admin}'\n`
	);
	console.log('Wrote .dev.vars');
} else {
	console.log(admin);
}
