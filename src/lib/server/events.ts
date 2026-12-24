import { env } from 'cloudflare:workers';
import type { Visitor } from './session.ts';

export interface ConsoleEvent {
	action: string;
	target?: string;
	targetId?: string;
	detail?: string;
}

/** The customer asked for in the address was deleted from this console. */
export async function deletedHere(customerId: string): Promise<boolean> {
	const asked = await env.STORE.prepare(
		`select 1 from event where action = 'customer-deletion-requested' and target_id = ?1 limit 1`
	)
		.bind(customerId)
		.first();
	return asked !== null;
}

/** Writes one line of the activity log. */
export async function record(
	admin: { id: string; email: string } | null,
	visitor: Visitor,
	event: ConsoleEvent
): Promise<void> {
	await env.STORE.prepare(
		`insert into event (at, admin_id, admin_email, action, target, target_id, detail, ip, country)
		 values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
	)
		.bind(
			Date.now(),
			admin?.id ?? null,
			admin?.email ?? '',
			event.action,
			event.target ?? '',
			event.targetId ?? '',
			event.detail ?? '',
			visitor.ip,
			visitor.country
		)
		.run();
}
