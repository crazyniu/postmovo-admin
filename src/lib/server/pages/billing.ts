import {
	boughtIn,
	channelLimit,
	monthlyRevenue,
	packageOf,
	packagePrice,
	pays,
	planInEffect,
	PLANS,
	stayed,
	STORES,
	trialOf,
	trialOver,
	type PlanId,
	type PlanRow,
	type Store
} from '#lib/plans.ts';
import { business } from '../business.ts';
import { planColumns } from './customers.ts';

export const GROUPS = ['paying', 'overdue', 'trial', 'given'] as const;
export type Group = (typeof GROUPS)[number];

export async function loadBilling(query: { group: Group | ''; page: number; size: number }) {
	const sql = await business();
	const rows = await sql<
		(PlanRow & {
			id: string;
			name: string;
			user_id: string | null;
			email: string | null;
			used_channels: number;
		})[]
	>`
		select o.id, o.name, u.id as user_id, u.email::text, ${planColumns(sql)},
			(select count(*) from social_accounts a join workspaces w on w.id = a.workspace_id
			  where w.organization_id = o.id and a.is_active)::int as used_channels
		from organizations o
		left join organization_plans p on p.organization_id = o.id
		left join organization_members m on m.organization_id = o.id and m.role = 'owner'
		left join users u on u.id = m.user_id`;

	const byPlan = Object.fromEntries(PLANS.map((plan) => [plan, 0])) as Record<PlanId, number>;
	const organizations = rows.map((row) => {
		const plan = planInEffect(row);
		const store = boughtIn(row);
		const bought = store && packageOf(row.plan);
		byPlan[plan] += 1;
		return {
			...row,
			in_effect: plan,
			trial_of: trialOf(row),
			trial_over: trialOver(row),
			limit: channelLimit(row),
			store,
			price: bought ? packagePrice(bought, row.billing_cycle) : 0,
			revenue: monthlyRevenue(row)
		};
	});
	const byStore = Object.fromEntries(
		STORES.map((store) => {
			const sold = organizations.filter((row) => row.store === store && pays(row));
			return [
				store,
				{ customers: sold.length, revenue: sold.reduce((sum, row) => sum + row.revenue, 0) }
			];
		})
	) as Record<Store, { customers: number; revenue: number }>;
	// Everyone with a package or a trial, those who pay most first.
	const listed = organizations
		.filter((row) => row.in_effect !== 'free' && row.in_effect !== 'none')
		.sort(
			(a, b) => b.revenue - a.revenue || PLANS.indexOf(a.in_effect) - PLANS.indexOf(b.in_effect)
		);
	const groups = {
		'': listed,
		paying: listed.filter(pays),
		overdue: listed.filter((row) => row.store && row.subscription_status === 'past_due'),
		trial: listed.filter((row) => row.in_effect === 'trial'),
		given: listed.filter((row) => !row.store && row.in_effect !== 'trial')
	};
	const shown = groups[query.group];
	return {
		byPlan,
		byStore,
		revenue: groups.paying.reduce((sum, row) => sum + row.revenue, 0),
		stayed: stayed(rows),
		counts: {
			all: listed.length,
			paying: groups.paying.length,
			overdue: groups.overdue.length,
			trial: groups.trial.length,
			given: groups.given.length
		},
		total: shown.length,
		organizations: shown.slice((query.page - 1) * query.size, query.page * query.size)
	};
}
