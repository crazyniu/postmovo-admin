export type PlanId = 'free' | 'trial' | 'essentials' | 'team';

export const PLANS: PlanId[] = ['team', 'essentials', 'trial', 'free'];

export const PLAN_NAMES: Record<PlanId, string> = {
	free: 'Free',
	trial: 'Team trial',
	essentials: 'Essentials',
	team: 'Team'
};

/** Monthly US dollars for each channel, up to and including the channel in `through`. */
const RATES: Record<'essentials' | 'team', { through: number; monthly: number }[]> = {
	essentials: [
		{ through: 10, monthly: 6 },
		{ through: 25, monthly: 4 },
		{ through: 50, monthly: 3 },
		{ through: 1000, monthly: 1 }
	],
	team: [
		{ through: 10, monthly: 12 },
		{ through: 25, monthly: 4 },
		{ through: 50, monthly: 3 },
		{ through: 1000, monthly: 2 }
	]
};

/** A year costs ten months. */
const YEARLY_MONTHS = 10;

/** What a subscription brings in a month, in US dollars. */
export function monthlyRevenue(plan: string, channels: number, cycle: string): number {
	if (plan !== 'essentials' && plan !== 'team') return 0;
	let total = 0;
	let counted = 0;
	for (const rate of RATES[plan]) {
		const quantity = Math.max(Math.min(channels, rate.through) - counted, 0);
		total += quantity * rate.monthly;
		counted += quantity;
	}
	return cycle === 'yearly' ? (total * YEARLY_MONTHS) / 12 : total;
}

const LIVE = ['active', 'trialing', 'past_due'];

export interface PlanRow {
	plan: string | null;
	channels: number | null;
	billing_cycle: string | null;
	trial_ends_at: Date | string | null;
	subscription_store: string | null;
	subscription_status: string | null;
}

/** The plan in effect. A paid plan outranks a trial that is still running. */
export function planInEffect(row: PlanRow, now = Date.now()): PlanId {
	if (row.plan === 'essentials' || row.plan === 'team') return row.plan;
	if (row.trial_ends_at && new Date(row.trial_ends_at).getTime() > now) return 'trial';
	return 'free';
}

/** Channels the Free plan connects. */
const FREE_CHANNELS = 3;

/** How many channels an organization may connect now, or null while its trial sets no limit. */
export function channelLimit(row: PlanRow, now = Date.now()): number | null {
	const plan = planInEffect(row, now);
	if (plan === 'trial') return null;
	return plan === 'free' ? FREE_CHANNELS : Math.max(row.channels ?? 0, 1);
}

/** Where a plan can be bought. On the web Paddle collects, in a phone app the phone's store. */
export const STORES = ['paddle', 'app_store', 'google_play'] as const;
export type Store = (typeof STORES)[number];

export const STORE_NAMES: Record<Store, string> = {
	paddle: 'Website',
	app_store: 'App Store',
	google_play: 'Google Play'
};

/** Where the running subscription was bought, or null when nobody pays: a paid plan was then given from here. */
export const boughtIn = (row: PlanRow): Store | null =>
	LIVE.includes(row.subscription_status ?? '')
		? (STORES.find((store) => store === row.subscription_store) ?? null)
		: null;
