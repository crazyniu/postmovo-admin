import { fromBase64, toBase64Url, utf8 } from './bytes.ts';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;

export function toBase32(bytes: Uint8Array): string {
	let bits = 0;
	let value = 0;
	let text = '';
	for (const byte of bytes) {
		value = (value << 8) | byte;
		bits += 8;
		while (bits >= 5) {
			text += ALPHABET[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
		value &= (1 << bits) - 1;
	}
	return bits > 0 ? text + ALPHABET[(value << (5 - bits)) & 31] : text;
}

export function fromBase32(text: string): Uint8Array<ArrayBuffer> {
	let bits = 0;
	let value = 0;
	const bytes: number[] = [];
	for (const character of text.toUpperCase().replace(/[\s=-]/g, '')) {
		const index = ALPHABET.indexOf(character);
		if (index < 0) throw new Error('not base32');
		value = (value << 5) | index;
		bits += 5;
		if (bits >= 8) {
			bytes.push((value >>> (bits - 8)) & 255);
			bits -= 8;
		}
		value &= (1 << bits) - 1;
	}
	return Uint8Array.from(bytes);
}

export const newTotpSecret = (): string => toBase32(crypto.getRandomValues(new Uint8Array(20)));

export async function totpCode(secret: string, step: number): Promise<string> {
	const key = await crypto.subtle.importKey(
		'raw',
		fromBase32(secret),
		{ name: 'HMAC', hash: 'SHA-1' },
		false,
		['sign']
	);
	const counter = new DataView(new ArrayBuffer(8));
	counter.setUint32(0, Math.floor(step / 2 ** 32));
	counter.setUint32(4, step >>> 0);
	const mac = new DataView(await crypto.subtle.sign('HMAC', key, counter.buffer));
	const offset = mac.getUint8(19) & 15;
	return String((mac.getUint32(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/**
 * The step the code belongs to, or 0. One step before and after now is accepted for clocks that
 * differ; a step that was used, or an earlier one, is not.
 */
export async function matchTotp(
	secret: string,
	code: string,
	lastStep: number,
	now = Date.now()
): Promise<number> {
	const current = Math.floor(now / 1000 / STEP_SECONDS);
	for (const step of [current, current - 1, current + 1]) {
		if (step > lastStep && (await totpCode(secret, step)) === code) return step;
	}
	return 0;
}

export function totpAddress(secret: string, email: string): string {
	const label = encodeURIComponent(`PostMovo Admin:${email}`);
	return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent('PostMovo Admin')}`;
}

async function sealingKey(key: string): Promise<CryptoKey> {
	return crypto.subtle.importKey('raw', fromBase64(key), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function seal(text: string, key: string): Promise<string> {
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const sealed = await crypto.subtle.encrypt(
		{ name: 'AES-GCM', iv },
		await sealingKey(key),
		utf8(text)
	);
	return `${toBase64Url(iv)}.${toBase64Url(new Uint8Array(sealed))}`;
}

export async function unseal(sealed: string, key: string): Promise<string> {
	const [iv = '', body = ''] = sealed.split('.');
	const plain = await crypto.subtle.decrypt(
		{ name: 'AES-GCM', iv: fromBase64(iv) },
		await sealingKey(key),
		fromBase64(body)
	);
	return new TextDecoder().decode(plain);
}
