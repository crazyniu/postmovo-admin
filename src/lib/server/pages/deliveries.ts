import { env } from 'cloudflare:workers';
import { business } from '../business.ts';
import { daysOf, fillDays, type Period } from '../period.ts';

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

/** What happened to every post of a period, for the charts above the list. */
export async function loadResults(period: Period) {
	const sql = await business();
	const zone = env.TIME_ZONE;
	const days = daysOf(period);
	const from = sql`(${days[0]!}::date)::timestamp at time zone ${zone}`;
	const at = sql`coalesce(case when r.status = 'published' then r.published_at end, p.actual_run_at, p.scheduled_at, r.updated_at)`;
	const [rows, reasons] = await Promise.all([
		sql<{ day: string; platform: string; status: Result; n: number }[]>`
			select to_char(${at} at time zone ${zone}, 'YYYY-MM-DD') as day, r.platform, r.status, count(*)::int as n
			from renditions r join publications p on p.id = r.publication_id
			where r.status = any(${[...RESULTS]}::text[]) and ${at} >= ${from}
			group by 1, 2, 3`,
		sql<{ platform: string; reason: string; n: number; total: number }[]>`
			select r.platform, coalesce(nullif(r.error_message, ''), nullif(r.error_code, ''), 'No reason given') as reason,
				count(*)::int as n, (count(*) over ())::int as total
			from renditions r join publications p on p.id = r.publication_id
			where r.status = 'failed' and ${at} >= ${from}
			group by 1, 2 order by 3 desc, 1 limit 5`
	]);
	const count = (status: Result, platform?: string) =>
		rows
			.filter((row) => row.status === status && (!platform || row.platform === platform))
			.reduce((sum, row) => sum + row.n, 0);
	return {
		days,
		delivered: fillDays(days, addUp(rows, 'published')),
		failed: fillDays(days, addUp(rows, 'failed')),
		totals: {
			published: count('published'),
			failed: count('failed'),
			publishing: count('publishing'),
			scheduled: count('scheduled')
		},
		networks: [...new Set(rows.map((row) => row.platform))]
			.map((platform) => ({
				platform,
				delivered: count('published', platform),
				failed: count('failed', platform)
			}))
			.filter((row) => row.delivered + row.failed > 0)
			.sort((a, b) => b.delivered + b.failed - a.delivered - a.failed),
		reasons: reasons.map(({ total: _, ...row }) => row),
		reasonsTotal: reasons[0]?.total ?? 0
	};
}

/** One row for every day with this result, whatever the network. */
function addUp(rows: { day: string; status: string; n: number }[], status: Result) {
	const byDay = new Map<string, number>();
	for (const row of rows) {
		if (row.status === status) byDay.set(row.day, (byDay.get(row.day) ?? 0) + row.n);
	}
	return [...byDay].map(([day, n]) => ({ day, n }));
}

export async function listDeliveries(query: DeliveryQuery) {
	const sql = await business();
	const zone = env.TIME_ZONE;
	const from = sql`(${daysOf(query.period)[0]!}::date)::timestamp at time zone ${zone}`;
	const at = sql`coalesce(case when r.status = 'published' then r.published_at end, p.actual_run_at, p.scheduled_at, r.updated_at)`;
	const like = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`;
	const matches = query.search
		? sql`(u.email::text ilike ${like} or w.name ilike ${like} or a.account_username ilike ${like})`
		: sql`true`;
	const [rows, counts] = await Promise.all([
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
			group by 1, 2`
	]);
	return {
		deliveries: rows.map(({ total: _, ...row }) => row),
		total: rows[0]?.total ?? 0,
		counts: [...counts]
	};
}
