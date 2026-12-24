import { env } from 'cloudflare:workers';
import {
	isPaidThroughPaddle,
	monthlyRevenue,
	planInEffect,
	PLANS,
	type PlanId,
	type PlanRow
} from '#lib/plans.ts';
import { business } from '../business.ts';
import { daysOf, fillDays, type Period } from '../period.ts';

export async function loadOverview(period: Period) {
	const sql = await business();
	const zone = env.TIME_ZONE;
	const days = daysOf(period);
	const from = sql`(${days[0]!}::date)::timestamp at time zone ${zone}`;
	const before = sql`(${days[0]!}::date - ${period}::int)::timestamp at time zone ${zone}`;
	const deliveredAt = sql`coalesce(case when r.status = 'published' then r.published_at end, p.actual_run_at, r.updated_at)`;

	const [totals, signUps, deliveries, networks, plans, newest, latest] = await Promise.all([
		sql<
			{
				customers: number;
				new_now: number;
				new_before: number;
				active: number;
				workspaces: number;
				channels: number;
				new_channels: number;
				reconnect: number;
				stuck_jobs: number;
				failed_jobs: number;
				scheduled: number;
			}[]
		>`
			select
				(select count(*) from users)::int as customers,
				(select count(*) from users where created_at >= ${from})::int as new_now,
				(select count(*) from users where created_at >= ${before} and created_at < ${from})::int as new_before,
				(select count(distinct user_id) from user_sessions
				  where coalesce(last_used_at, created_at) > now() - interval '7 days')::int as active,
				(select count(*) from workspaces)::int as workspaces,
				(select count(*) from social_accounts where is_active)::int as channels,
				(select count(*) from social_accounts where is_active and created_at >= ${from})::int as new_channels,
				(select count(*) from social_accounts where is_active and coalesce(preflight_failure, '') <> '')::int as reconnect,
				(select count(*) from jobs where status = 'pending' and run_at < now() - interval '10 minutes')::int as stuck_jobs,
				(select count(*) from jobs where status = 'failed' and created_at > now() - interval '7 days')::int as failed_jobs,
				(select count(*) from publications where status = 'scheduled' and scheduled_at > now())::int as scheduled`,
		sql<{ day: string; n: number }[]>`
			select to_char(created_at at time zone ${zone}, 'YYYY-MM-DD') as day, count(*)::int as n
			from users where created_at >= ${from} group by 1`,
		sql<{ day: string | null; status: string; n: number }[]>`
			select case when ${deliveredAt} >= ${from}
			         then to_char(${deliveredAt} at time zone ${zone}, 'YYYY-MM-DD') end as day,
			       r.status, count(*)::int as n
			from renditions r join publications p on p.id = r.publication_id
			where r.status in ('published', 'failed') and ${deliveredAt} >= ${before}
			group by 1, 2`,
		sql<{ platform: string; n: number }[]>`
			select platform, count(*)::int as n from social_accounts where is_active group by 1 order by 2 desc, 1`,
		sql<PlanRow[]>`
			select p.plan, p.channels, p.billing_cycle, p.trial_ends_at, p.paddle_subscription_id, p.subscription_status
			from organizations o left join organization_plans p on p.organization_id = o.id`,
		sql<
			{ id: string; email: string; display_name: string; avatar_url: string; created_at: Date }[]
		>`
			select id, email::text, display_name, avatar_url, created_at from users order by created_at desc limit 5`,
		sql<
			{
				id: string;
				platform: string;
				status: string;
				user_id: string | null;
				email: string | null;
				workspace: string;
				at: Date;
			}[]
		>`
			select r.id, r.platform, r.status, u.id as user_id, u.email::text, w.name as workspace, ${deliveredAt} as at
			from renditions r join publications p on p.id = r.publication_id
			join workspaces w on w.id = p.workspace_id left join users u on u.id = p.created_by
			where r.status in ('published', 'failed', 'publishing')
			order by at desc limit 5`
	]);

	const total = totals[0]!;
	const byPlan = Object.fromEntries(PLANS.map((plan) => [plan, 0])) as Record<PlanId, number>;
	let revenue = 0;
	let paying = 0;
	for (const row of plans) {
		byPlan[planInEffect(row)] += 1;
		if (isPaidThroughPaddle(row)) {
			paying += 1;
			revenue += monthlyRevenue(row.plan ?? '', row.channels ?? 0, row.billing_cycle ?? '');
		}
	}

	const ofStatus = (status: string) =>
		deliveries.flatMap((row) =>
			row.status === status && row.day ? [{ day: row.day, n: row.n }] : []
		);
	const delivered = fillDays(days, ofStatus('published'));
	const failed = fillDays(days, ofStatus('failed'));
	const sum = (values: number[]) => values.reduce((all, value) => all + value, 0);

	return {
		days,
		totals: {
			...total,
			delivered: sum(delivered),
			deliveredBefore: deliveries.find((row) => row.status === 'published' && !row.day)?.n ?? 0,
			failed: sum(failed),
			revenue,
			paying
		},
		signUps: fillDays(days, [...signUps]),
		delivered,
		failed,
		networks: [...networks],
		plans: byPlan,
		newest: [...newest],
		latest: [...latest]
	};
}
