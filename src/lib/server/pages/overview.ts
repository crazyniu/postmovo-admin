import { env } from 'cloudflare:workers';
import {
	boughtIn,
	monthlyRevenue,
	planInEffect,
	PLANS,
	STORES,
	type PlanId,
	type PlanRow,
	type Store
} from '#lib/plans.ts';
import { METHODS, SURFACES, type Method, type Surface } from '#lib/sign-ups.ts';
import { business } from '../business.ts';
import { daysOf, fillDays, type Period } from '../period.ts';
import { paysNow, planOf, sourceIn, type SignUp } from './customers.ts';

/** How many people did something, and how many of them pay. */
export interface Share {
	customers: number;
	paying: number;
}

export async function loadOverview(period: Period) {
	const sql = await business();
	const zone = env.TIME_ZONE;
	const days = daysOf(period);
	const from = sql`(${days[0]!}::date)::timestamp at time zone ${zone}`;
	const before = sql`(${days[0]!}::date - ${period}::int)::timestamp at time zone ${zone}`;
	const deliveredAt = sql`coalesce(case when r.status = 'published' then r.published_at end, p.actual_run_at, r.updated_at)`;

	const [totals, signUps, joined, deliveries, networks, plans, newest, latest] = await Promise.all([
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
		// Who joined in the period, counted once in all and once each by surface, sign-in and source.
		sql<
			{
				part: number;
				surface: Surface;
				method: Method;
				source: string | null;
				medium: string;
				customers: number;
				connected: number;
				posted: number;
				tried: number;
				paying: number;
			}[]
		>`
			select grouping(surface, method, source, medium)::int as part, surface, method, source, medium,
				count(*)::int as customers,
				(count(*) filter (where connected))::int as connected,
				(count(*) filter (where posted))::int as posted,
				(count(*) filter (where tried))::int as tried,
				(count(*) filter (where paying))::int as paying
			from (
				select coalesce(s.surface, 'web') as surface, coalesce(s.method, 'email') as method, ${sourceIn(sql)} as source,
					coalesce(s.medium, '') as medium,
					exists (select 1 from social_accounts a join workspace_members m on m.workspace_id = a.workspace_id
					  where m.user_id = u.id) as connected,
					exists (select 1 from publications p where p.created_by = u.id and p.status = 'published') as posted,
					exists (select 1 from organization_members m join organization_plans p on p.organization_id = m.organization_id
					  where m.user_id = u.id and m.role = 'owner' and p.trial_started_at is not null) as tried,
					${paysNow(sql)} as paying
				from users u left join user_sign_ups s on s.user_id = u.id
				where u.created_at >= ${from}
			) people
			group by grouping sets ((), (surface), (method), (source, medium))`,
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
			select p.plan, p.channels, p.billing_cycle, p.trial_ends_at, p.subscription_store, p.subscription_status
			from organizations o left join organization_plans p on p.organization_id = o.id`,
		sql<
			(SignUp & {
				id: string;
				email: string;
				display_name: string;
				avatar_url: string;
				created_at: Date;
				plan: PlanId;
			})[]
		>`
			select u.id, u.email::text, u.display_name, u.avatar_url, u.created_at, ${planOf(sql)} as plan,
				coalesce(s.surface, 'web') as surface, coalesce(s.method, 'email') as method, ${sourceIn(sql)} as source,
				coalesce(s.medium, '') as medium
			from users u left join user_sign_ups s on s.user_id = u.id order by u.created_at desc limit 6`,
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
	const byStore = Object.fromEntries(
		STORES.map((store) => [store, { customers: 0, revenue: 0 }])
	) as Record<Store, { customers: number; revenue: number }>;
	const soon = Date.now() + 7 * 86_400_000;
	let ending = 0;
	for (const row of plans) {
		const plan = planInEffect(row);
		byPlan[plan] += 1;
		if (plan === 'trial' && new Date(row.trial_ends_at!).getTime() < soon) ending += 1;
		const store = boughtIn(row);
		if (!store) continue;
		byStore[store].customers += 1;
		byStore[store].revenue += monthlyRevenue(
			row.plan ?? '',
			row.channels ?? 0,
			row.billing_cycle ?? ''
		);
	}
	const paying = STORES.reduce((all, store) => all + byStore[store].customers, 0);
	const revenue = STORES.reduce((all, store) => all + byStore[store].revenue, 0);

	/** grouping() sets one bit for every column a row does not split by, the last column first. */
	const ALL = 0b1111;
	const SURFACE = 0b0111;
	const METHOD = 0b1011;
	const SOURCE = 0b1100;
	const shareOf = (row: Share | undefined): Share => ({
		customers: row?.customers ?? 0,
		paying: row?.paying ?? 0
	});
	const everyone = joined.find((row) => row.part === ALL);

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
			paying,
			trials: byPlan.trial,
			ending
		},
		joined: {
			customers: everyone?.customers ?? 0,
			connected: everyone?.connected ?? 0,
			posted: everyone?.posted ?? 0,
			tried: everyone?.tried ?? 0,
			paying: everyone?.paying ?? 0
		},
		surfaces: SURFACES.map((surface) => ({
			surface,
			...shareOf(joined.find((row) => row.part === SURFACE && row.surface === surface))
		})),
		methods: METHODS.map((method) => ({
			method,
			...shareOf(joined.find((row) => row.part === METHOD && row.method === method))
		})),
		sources: joined
			.filter((row) => row.part === SOURCE)
			.map((row) => ({ source: row.source, medium: row.medium, ...shareOf(row) }))
			.toSorted((a, b) => b.customers - a.customers || b.paying - a.paying),
		stores: byStore,
		signUps: fillDays(days, [...signUps]),
		delivered,
		failed,
		networks: [...networks],
		plans: byPlan,
		newest: [...newest],
		latest: [...latest]
	};
}
