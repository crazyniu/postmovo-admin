import { env } from 'cloudflare:workers';
import { pageNumber } from '#lib/server/page-number.ts';

const PAGE_SIZE = 40;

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
	const [events, count] = await env.STORE.batch([
		env.STORE.prepare(
			`select id, at, admin_email, action, target, target_id, detail, ip, country
			 from event order by id desc limit ?1 offset ?2`
		).bind(PAGE_SIZE, (page - 1) * PAGE_SIZE),
		env.STORE.prepare('select count(*) as n from event')
	]);
	return {
		events: events!.results as unknown as EventRow[],
		total: (count!.results[0] as { n: number }).n,
		page,
		size: PAGE_SIZE
	};
}
