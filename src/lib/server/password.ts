import bcrypt from 'bcryptjs';
import { sha256, toBase64Url } from './bytes.ts';

export const MIN_PASSWORD = 12;

// bcrypt reads only 72 bytes, so it gets a digest of the password.
const PREFIX = '$bcrypt-sha256$';
// Never a credential: it keeps an unknown email as slow as a wrong password.
const NOBODY = '$2b$11$7EqJtq98hPqEX7fNZaFWoO5EFnENhRcwkpvaUnZeRsAG57IB6du9e';

async function digest(password: string): Promise<string> {
	const base64 = toBase64Url(await sha256(password));
	return base64.replaceAll('-', '+').replaceAll('_', '/');
}

export async function hashPassword(password: string): Promise<string> {
	return PREFIX + (await bcrypt.hash(await digest(password), 11));
}

export async function checkPassword(password: string, hash: string | undefined): Promise<boolean> {
	const candidate = await digest(password);
	if (!hash?.startsWith(PREFIX)) {
		await bcrypt.compare(candidate, NOBODY);
		return false;
	}
	return bcrypt.compare(candidate, hash.slice(PREFIX.length));
}
