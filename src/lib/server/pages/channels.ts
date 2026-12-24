import { env } from 'cloudflare:workers';
import { business } from '../business.ts';
import { daysOf, fillDays, type Period } from '../period.ts';

/** Rows on one page of the channels that have to be connected again. */
export const BROKEN = 5;

export async function loadChannels(period: Period, brokenPage: number) {
	const sql = await business();
	const zone = env.TIME_ZONE;
	const days = daysOf(period);
	const from = sql`(${days[0]!}::date)::timestamp at time zone ${zone}`;
	const at = sql`coalesce(case when r.status = 'published' then r.published_at end, p.actual_run_at, r.updated_at)`;
	const broken = sql`a.is_active and (coalesce(a.preflight_failure, '') <> '' or coalesce(a.error_message, '') <> '')`;
	const [networks, results, added, customers, again] = await Promise.all([
		sql<
			{
				platform: string;
				connected: number;
				ended: number;
				again: number;
				workspaces: number;
				added: number;
			}[]
		>`
			select a.platform,
				(count(*) filter (where a.is_active))::int as connected,
				(count(*) filter (where not a.is_active))::int as ended,
				(count(*) filter (where ${broken}))::int as again,
				(count(distinct a.workspace_id) filter (where a.is_active))::int as workspaces,
				(count(*) filter (where a.is_active and a.created_at >= ${from}))::int as added
			from social_accounts a group by 1`,
		sql<{ platform: string; status: string; day: string; n: number }[]>`
			select r.platform, r.status, to_char(${at} at time zone ${zone}, 'YYYY-MM-DD') as day, count(*)::int as n
			from renditions r join publications p on p.id = r.publication_id
			where r.status in ('published', 'failed') and ${at} >= ${from} group by 1, 2, 3`,
		sql<{ day: string; n: number }[]>`
			select to_char(created_at at time zone ${zone}, 'YYYY-MM-DD') as day, count(*)::int as n
			from social_accounts where is_active and created_at >= ${from} group by 1`,
		sql<{ connecting: number; everyone: number }[]>`
			select (select count(distinct w.organization_id) from social_accounts a join workspaces w on w.id = a.workspace_id
			         where a.is_active)::int as connecting,
			       (select count(*) from organizations)::int as everyone`,
		sql<
			{
				id: string;
				platform: string;
				account_username: string;
				problem: string;
				workspace: string;
				user_id: string | null;
				email: string | null;
				total: number;
			}[]
		>`
			select a.id, a.platform, a.account_username, w.name as workspace, u.id as user_id, u.email::text,
				coalesce(nullif(a.error_message, ''), a.preflight_failure) as problem, (count(*) over ())::int as total
			from social_accounts a join workspaces w on w.id = a.workspace_id
			left join organizations o on o.id = w.organization_id left join users u on u.id = o.created_by
			where ${broken}
			order by a.created_at desc limit ${BROKEN} offset ${(brokenPage - 1) * BROKEN}`
	]);
	const byDay = (platform: string, status: string) =>
		fillDays(
			days,
			results.filter((row) => row.platform === platform && row.status === status)
		);
	const sum = (values: number[]) => values.reduce((all, value) => all + value, 0);
	const connected = sum(networks.map((row) => row.connected));
	const newByDay = fillDays(days, [...added]);
	// The channels connected at the end of each day, counted back from today.
	let running = connected - sum(newByDay);
	const growth = newByDay.map((n) => (running += n));

	return {
		days,
		growth,
		totals: {
			connected,
			added: sum(newByDay),
			connecting: customers[0]!.connecting,
			everyone: customers[0]!.everyone
		},
		networks: networks
			.map((row) => {
				const delivered = byDay(row.platform, 'published');
				const failed = byDay(row.platform, 'failed');
				return { ...row, delivered, failed, sent: sum(delivered), lost: sum(failed) };
			})
			.filter((row) => row.connected > 0 || row.sent + row.lost > 0)
			.sort((a, b) => b.connected - a.connected || b.sent - a.sent),
		broken: again.map(({ total: _, ...row }) => row),
		brokenTotal: sum(networks.map((row) => row.again))
	};
}
