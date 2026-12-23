import { env } from 'cloudflare:workers';
import { leaveEmptyPage, pageNumber, pageSize } from '#lib/server/page-number.ts';

const SIGN_INS = `action in ('signed-in', 'signed-out', 'sign-in-refused')`;
const KINDS = { '': 'true', changes: `not ${SIGN_INS}`, 'sign-ins': SIGN_INS };

interface EventRow {
	id: number;
	at: number;
	admin_email: string;
	action: string;
	target: string;
	target_id: string;
	detail: string;
	ip: string;
	country: string;
}

export async function load({ url }) {
	const page = pageNumber(url);
	const size = pageSize(url);
	const asked = url.searchParams.get('kind') ?? '';
	const kind = Object.hasOwn(KINDS, asked) ? (asked as keyof typeof KINDS) : '';
	const [events, count] = await env.STORE.batch([
		env.STORE.prepare(
			`select id, at, admin_email, action, target, target_id, detail, ip, country
			 from event where ${KINDS[kind]} order by id desc limit ?1 offset ?2`
		).bind(size, (page - 1) * size),
		env.STORE.prepare(
			`select count(*) as every, count(*) filter (where ${SIGN_INS}) as sign_ins from event`
		)
	]);
	leaveEmptyPage(url, events!.results);
	const { every, sign_ins: signIns } = count!.results[0] as { every: number; sign_ins: number };
	const counts = { '': every, changes: every - signIns, 'sign-ins': signIns };
	return {
		events: events!.results as unknown as EventRow[],
		counts,
		total: counts[kind],
		page,
		size
	};
}
