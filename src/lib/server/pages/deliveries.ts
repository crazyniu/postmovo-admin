import { env } from 'cloudflare:workers';
import { business } from '../business.ts';
import { daysOf, type Period } from '../period.ts';

export const RESULTS = ['failed', 'published', 'publishing', 'scheduled'] as const;
export type Result = (typeof RESULTS)[number];
/** What the list shows without a filter: everything but the posts whose time has not come. */
const STARTED: Result[] = ['failed', 'published', 'publishing'];

export interface DeliveryQuery {
	result: Result | '';
	network: string;
	search: string;
	period: Period;
	page: number;
	size: number;
}

export async function listDeliveries(query: DeliveryQuery) {
	const sql = await business();
	const zone = env.TIME_ZONE;
	const from = sql`(${daysOf(query.period)[0]!}::date)::timestamp at time zone ${zone}`;
	const at = sql`coalesce(p.actual_run_at, p.scheduled_at, r.updated_at)`;
	const like = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`;
	const matches = query.search
		? sql`(u.email::text ilike ${like} or w.name ilike ${like} or a.account_username ilike ${like})`
		: sql`true`;
	const [rows, counts, reasons] = await Promise.all([
		sql<
			{
				id: string;
				platform: string;
				account_username: string | null;
				status: string;
				output_profile: string;
				error_message: string | null;
				error_code: string;
				error_http_status: number;
				error_retry_at: Date | null;
				external_url: string | null;
				workspace: string;
				user_id: string | null;
				email: string | null;
				at: Date;
				total: number;
			}[]
		>`
			select r.id, r.platform, a.account_username, r.status, r.output_profile, r.error_message, r.error_code,
				r.error_http_status::int, r.error_retry_at, r.external_url, w.name as workspace,
				u.id as user_id, u.email::text, ${at} as at, (count(*) over ())::int as total
			from renditions r
			join publications p on p.id = r.publication_id
			join workspaces w on w.id = p.workspace_id
			left join users u on u.id = p.created_by
			left join social_accounts a on a.id = r.social_account_id
			where r.status = any(${query.result ? [query.result] : STARTED}::text[])
				and ${query.network ? sql`r.platform = ${query.network}` : sql`true`}
				and ${at} >= ${from} and ${matches}
			order by at ${query.result === 'scheduled' ? sql`asc` : sql`desc`}
			limit ${query.size} offset ${(query.page - 1) * query.size}`,
		sql<{ platform: string; status: string; n: number }[]>`
			select r.platform, r.status, count(*)::int as n
			from renditions r join publications p on p.id = r.publication_id
			join workspaces w on w.id = p.workspace_id left join users u on u.id = p.created_by
			left join social_accounts a on a.id = r.social_account_id
			where r.status = any(${[...RESULTS]}::text[]) and ${at} >= ${from} and ${matches}
			group by 1, 2`,
		sql<{ platform: string; reason: string; n: number }[]>`
			select r.platform, coalesce(nullif(r.error_message, ''), nullif(r.error_code, ''), 'No reason given') as reason,
				count(*)::int as n
			from renditions r join publications p on p.id = r.publication_id
			where r.status = 'failed' and ${at} >= ${from}
			group by 1, 2 order by 3 desc limit 5`
	]);
	return {
		deliveries: rows.map(({ total: _, ...row }) => row),
		total: rows[0]?.total ?? 0,
		counts: [...counts],
		reasons: [...reasons]
	};
}
