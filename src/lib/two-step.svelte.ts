import { createQuery } from '@tanstack/svelte-query';
import { securityStatusQueryOptions } from '@openpost/query-catalog';
import { authQueryAPI } from '@openpost/web/lib/query/auth.ts';

/** Whether the signed-in operator has a second factor. The server refuses the admin API without one. */
export function createTwoStep() {
	const status = createQuery(() => securityStatusQueryOptions(authQueryAPI));
	const ready = $derived(
		Boolean(status.data?.totp_enabled) || Boolean(status.data?.passkeys?.length)
	);
	return {
		get loading() {
			return status.isPending;
		},
		get missing() {
			return status.data !== undefined && !ready;
		}
	};
}
