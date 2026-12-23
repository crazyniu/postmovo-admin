import { sha256, toHex } from './bytes.ts';

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const LENGTH = 16;
const COUNT = 10;
// Part of the stored hashes since the first codes; changing it voids every code in use.
const DOMAIN = 'openpost:mfa-recovery:v1:';

function newCode(): string {
	let code = '';
	while (code.length < LENGTH) {
		for (const byte of crypto.getRandomValues(new Uint8Array(LENGTH))) {
			// Bytes past the last full round would make some letters likelier.
			if (byte < 256 - (256 % ALPHABET.length) && code.length < LENGTH) {
				code += ALPHABET[byte % ALPHABET.length];
			}
		}
	}
	return code;
}

export const newRecoveryCodes = (): string[] => Array.from({ length: COUNT }, newCode);

export const showRecoveryCode = (code: string): string => code.match(/.{4}/g)!.join('-');

/** The stored form of a code, or nothing when the text cannot be one. */
export async function recoveryHash(text: string): Promise<string | null> {
	const code = text.toUpperCase().replace(/[\s-]/g, '');
	if (code.length !== LENGTH || [...code].some((letter) => !ALPHABET.includes(letter))) return null;
	return toHex(await sha256(DOMAIN + code));
}
