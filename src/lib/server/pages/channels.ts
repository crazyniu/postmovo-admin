import { env } from 'cloudflare:workers';
import { business } from '../business.ts';
import { daysOf, type Period } from '../period.ts';

export async function loadChannels(period: Period) {
	const sql = await business();
	const zone = env.TIME_ZONE;
	const from = sql`(${daysOf(period)[0]!}::date)::timestamp at time zone ${zone}`;
	const at = sql`coalesce(p.actual_run_at, r.updated_at)`;
	const [networks, results, broken] = await Promise.all([
		sql<{ platform: string; connected: number; ended: number; customers: number; added: number }[]>`
			select platform,
				(count(*) filter (where is_active))::int as connected,
				(count(*) filter (where not is_active))::int as ended,
				(count(distinct workspace_id) filter (where is_active))::int as customers,
				(count(*) filter (where created_at >= ${from}))::int as added
			from social_accounts group by 1`,
		sql<{ platform: string; status: string; n: number }[]>`
			select r.platform, r.status, count(*)::int as n
			from renditions r join publications p on p.id = r.publication_id
			where r.status in ('published', 'failed') and ${at} >= ${from} group by 1, 2`,
		sql<
			{
				id: string;
				platform: string;
				account_username: string;
				problem: string;
				workspace: string;
				user_id: string | null;
				email: string | null;
			}[]
		>`
			select a.id, a.platform, a.account_username, w.name as workspace, u.id as user_id, u.email::text,
				coalesce(nullif(a.error_message, ''), a.preflight_failure) as problem
			from social_accounts a join workspaces w on w.id = a.workspace_id
			left join organizations o on o.id = w.organization_id left join users u on u.id = o.created_by
			where a.is_active and (coalesce(a.preflight_failure, '') <> '' or coalesce(a.error_message, '') <> '')
			order by a.created_at desc limit 50`
	]);
	const count = (platform: string, status: string) =>
		results.find((row) => row.platform === platform && row.status === status)?.n ?? 0;
	return {
		networks: networks
			.map((row) => ({
				...row,
				delivered: count(row.platform, 'published'),
				failed: count(row.platform, 'failed')
			}))
			.sort((a, b) => b.connected - a.connected || b.delivered - a.delivered),
		broken: [...broken]
	};
}
