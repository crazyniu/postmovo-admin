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
import { business } from '../business.ts';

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
			renews_at: Date | null;
			ends_at: Date | null;
			updated_at: Date | null;
		})[]
	>`
		select o.id, o.name, u.id as user_id, u.email::text, p.plan, p.channels, p.billing_cycle, p.trial_ends_at,
			p.subscription_store, p.subscription_status, p.renews_at, p.ends_at, p.updated_at,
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
		byPlan[plan] += 1;
		return {
			...row,
			in_effect: plan,
			store,
			revenue: store
				? monthlyRevenue(row.plan ?? '', row.channels ?? 0, row.billing_cycle ?? '')
				: 0
		};
	});
	const byStore = Object.fromEntries(
		STORES.map((store) => {
			const sold = organizations.filter((row) => row.store === store);
			return [
				store,
				{ customers: sold.length, revenue: sold.reduce((sum, row) => sum + row.revenue, 0) }
			];
		})
	) as Record<Store, { customers: number; revenue: number }>;
	const soon = Date.now() + 7 * 86_400_000;
	// Everyone on more than Free, those who pay most first.
	const listed = organizations
		.filter((row) => row.in_effect !== 'free')
		.sort(
			(a, b) => b.revenue - a.revenue || PLANS.indexOf(a.in_effect) - PLANS.indexOf(b.in_effect)
		);
	const groups = {
		'': listed,
		paying: listed.filter((row) => row.store),
		overdue: listed.filter((row) => row.store && row.subscription_status === 'past_due'),
		trial: listed.filter((row) => row.in_effect === 'trial'),
		given: listed.filter((row) => !row.store && row.in_effect !== 'trial')
	};
	const shown = groups[query.group];
	return {
		byPlan,
		byStore,
		revenue: groups.paying.reduce((sum, row) => sum + row.revenue, 0),
		ending: groups.trial.filter((row) => new Date(row.trial_ends_at!).getTime() < soon).length,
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
