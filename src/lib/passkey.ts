import {
	browserSupportsWebAuthn,
	startAuthentication,
	startRegistration
} from '@simplewebauthn/browser';

export const passkeysWork = (): boolean => browserSupportsWebAuthn();

export class PasskeyError extends Error {}

async function answer<T>(response: Response): Promise<T> {
	const body = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
	if (!response.ok || !body) {
		throw new PasskeyError(body?.error ?? 'The console did not answer. Try again.');
	}
	return body;
}

/** What to tell someone whose browser ended the passkey dialog. */
function explain(error: unknown): PasskeyError {
	if (error instanceof PasskeyError) return error;
	const name = error instanceof Error ? error.name : '';
	if (name === 'NotAllowedError' || name === 'AbortError') {
		return new PasskeyError('The passkey was not used. Try again, or sign in with your password.');
	}
	if (name === 'InvalidStateError') {
		return new PasskeyError('This device already has a passkey for the console.');
	}
	return new PasskeyError('The passkey did not work in this browser.');
}

/** Asks the browser for a passkey and sends what it answers to the same address. */
export async function usePasskey<T>(address: string): Promise<T> {
	try {
		const optionsJSON = await answer<Parameters<typeof startAuthentication>[0]['optionsJSON']>(
			await fetch(address)
		);
		const response = await startAuthentication({ optionsJSON });
		return await answer<T>(
			await fetch(address, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(response)
			})
		);
	} catch (error) {
		throw explain(error);
	}
}

export async function addPasskey(address: string, name: string): Promise<void> {
	try {
		const optionsJSON = await answer<Parameters<typeof startRegistration>[0]['optionsJSON']>(
			await fetch(address)
		);
		const response = await startRegistration({ optionsJSON });
		await answer(
			await fetch(address, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name, response })
			})
		);
	} catch (error) {
		throw explain(error);
	}
}
