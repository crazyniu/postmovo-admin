import bcrypt from 'bcryptjs';
import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { checkPassword, hashPassword } from '../src/lib/server/password.ts';
import { afterSignIn } from '../src/lib/server/next.ts';
import { newRecoveryCodes, recoveryHash, showRecoveryCode } from '../src/lib/server/recovery.ts';
import {
	fromBase32,
	matchTotp,
	newTotpSecret,
	seal,
	toBase32,
	totpAddress,
	totpCode,
	unseal
} from '../src/lib/server/totp.ts';

describe('authenticator codes', () => {
	// RFC 6238, appendix B: the SHA-1 rows, last six digits.
	const secret = toBase32(new TextEncoder().encode('12345678901234567890'));
	const rows: [number, string][] = [
		[59, '287082'],
		[1111111109, '081804'],
		[1111111111, '050471'],
		[1234567890, '005924'],
		[2000000000, '279037'],
		[20000000000, '353130']
	];
	test.each(rows)('at second %d', async (second, code) => {
		expect(await totpCode(secret, Math.floor(second / 30))).toBe(code);
	});
	test('base32 is read back, with spaces and small letters too', () => {
		expect(secret).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
		expect(new TextDecoder().decode(fromBase32('gezd gnbv gy3t qojq'))).toBe('1234567890');
		expect(fromBase32(newTotpSecret())).toHaveLength(20);
	});
	test('a code works one step early or late, and only once', async () => {
		const now = 1111111109_000;
		const step = Math.floor(1111111109 / 30);
		for (const near of [step - 1, step, step + 1]) {
			expect(await matchTotp(secret, await totpCode(secret, near), 0, now)).toBe(near);
		}
		expect(await matchTotp(secret, await totpCode(secret, step - 2), 0, now)).toBe(0);
		expect(await matchTotp(secret, await totpCode(secret, step), step, now)).toBe(0);
	});
	test('the address names the console and the account', () => {
		const url = new URL(totpAddress(secret, 'a+b@example.com'));
		expect(decodeURIComponent(url.pathname)).toContain('Admin:a+b@example.com');
		expect(url.searchParams.get('issuer')).toBe('Admin');
	});
	test('a sealed secret opens only with its own key', async () => {
		const key = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64');
		const mine = key();
		const sealed = await seal(secret, mine);
		expect(sealed).not.toContain(secret);
		expect(await unseal(sealed, mine)).toBe(secret);
		expect(unseal(sealed, key())).rejects.toThrow();
	});
});

describe('recovery codes', () => {
	test('ten different ones, read however they are typed', async () => {
		const codes = newRecoveryCodes();
		expect(new Set(codes).size).toBe(10);
		const code = codes[0]!;
		const stored = await recoveryHash(code);
		expect(stored).toMatch(/^[0-9a-f]{64}$/);
		expect(await recoveryHash(` ${showRecoveryCode(code).toLowerCase()} `)).toBe(stored);
	});
	test('text that cannot be a code has no stored form', async () => {
		for (const text of ['', '123456', 'O0I1-O0I1-O0I1-O0I1', '2222-2222-2222-222']) {
			expect(await recoveryHash(text)).toBeNull();
		}
	});
});

describe('passwords', () => {
	test('only the right one opens, past the 72 bytes bcrypt reads', async () => {
		const long = 'x'.repeat(80);
		const hash = await hashPassword(long + 'a');
		expect(await checkPassword(long + 'a', hash)).toBe(true);
		expect(await checkPassword(long + 'b', hash)).toBe(false);
		expect(await checkPassword(long + 'a', undefined)).toBe(false);
	});
	test('takes hashes other programs made of the same digest', async () => {
		const digest = createHash('sha256').update('Größe und 長い password').digest('base64');
		const hash = `$bcrypt-sha256$${await bcrypt.hash(digest.replace(/=+$/, ''), 4)}`;
		expect(await checkPassword('Größe und 長い password', hash)).toBe(true);
		expect(await checkPassword('Grosse und 長い password', hash)).toBe(false);
	});
});

describe('the page after signing in', () => {
	const to = (next: string) =>
		afterSignIn(new URL(`https://console.test/login?next=${encodeURIComponent(next)}`));
	test('is one of the console', () => {
		expect(to('/customers?search=a')).toBe('/customers?search=a');
	});
	test('is never another site or the sign-in page', () => {
		for (const next of [
			'https://evil.test/x',
			'https://console.test//example.invalid/next',
			'https://console.test/a/..//example.invalid/next',
			'//evil.test',
			'/\\evil.test',
			'javascript:alert(1)',
			'/login?next=/x',
			''
		]) {
			expect(to(next)).toBe('/');
		}
	});
});
