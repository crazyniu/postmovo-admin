/** What is sold, the smallest first: its price a month in US dollars and the channels it connects. */
export const PACKAGES = {
	essentials: { monthly: 19, channels: 5 },
	team: { monthly: 39, channels: 15 },
	agency: { monthly: 99, channels: 100 }
};
export type PackageId = keyof typeof PACKAGES;

/** `none` is somebody who joined after the Free plan ended and has picked no package. */
export type PlanId = PackageId | 'trial' | 'free' | 'none';

export const PLANS: PlanId[] = ['agency', 'team', 'essentials', 'trial', 'free', 'none'];

export const PLAN_NAMES: Record<PlanId, string> = {
	none: 'No plan',
	free: 'Free',
	trial: 'Trial',
	essentials: 'Essentials',
	team: 'Team',
	agency: 'Agency'
};

/** A year costs ten months. */
const YEARLY_MONTHS = 10;

export const packageOf = (plan: string | null): PackageId | null =>
	plan && Object.hasOwn(PACKAGES, plan) ? (plan as PackageId) : null;

/** What a package costs for one period, in US dollars. */
export function packagePrice(id: PackageId, cycle: string | null): number {
	return PACKAGES[id].monthly * (cycle === 'yearly' ? YEARLY_MONTHS : 1);
}

export interface PlanRow {
	plan: string | null;
	/** Channels granted from here beside the package's own; the larger number counts. */
	channels: number | null;
	billing_cycle: string | null;
	trial_started_at: Date | string | null;
	/** The end of a trial without a card. One with a card ends with its subscription's period. */
	trial_ends_at: Date | string | null;
	/** When a trial with a card ends or ended. Null for a subscription paid from the start. */
	card_trial_ends_at: Date | string | null;
	subscription_store: string | null;
	subscription_status: string | null;
	renews_at: Date | string | null;
	/** Set while a cancellation waits for the end of the period. */
	ends_at: Date | string | null;
	/** Whether the Free plan had ended when the organization was made. */
	free_ended: boolean;
}

const LIVE = ['active', 'trialing', 'past_due'];

/** Where a plan can be bought. On the web Paddle collects, in a phone app the phone's store. */
export const STORES = ['paddle', 'app_store', 'google_play'] as const;
export type Store = (typeof STORES)[number];

export const STORE_NAMES: Record<Store, string> = {
	paddle: 'Website',
	app_store: 'App Store',
	google_play: 'Google Play'
};

/**
 * Where the running subscription was bought, its trial included, or null when there is none: a
 * package was then given from here.
 */
export const boughtIn = (row: PlanRow): Store | null =>
	LIVE.includes(row.subscription_status ?? '')
		? (STORES.find((store) => store === row.subscription_store) ?? null)
		: null;

/** Whether a customer pays. A trial with a card does not yet. */
export const pays = (row: PlanRow): boolean =>
	boughtIn(row) !== null && row.subscription_status !== 'trialing';

/** What a customer brings in a month, in US dollars. */
export function monthlyRevenue(row: PlanRow): number {
	const id = packageOf(row.plan);
	if (!id || !pays(row)) return 0;
	return packagePrice(id, row.billing_cycle) / (row.billing_cycle === 'yearly' ? 12 : 1);
}

/** The plan in effect. */
export function planInEffect(row: PlanRow, now = Date.now()): PlanId {
	const id = packageOf(row.plan);
	if (id) return boughtIn(row) && !pays(row) ? 'trial' : id;
	if (row.trial_ends_at && new Date(row.trial_ends_at).getTime() > now) return 'trial';
	return row.free_ended ? 'none' : 'free';
}

/** The package a trial is of. One without a card is of Team. */
export const trialOf = (row: PlanRow): PackageId => packageOf(row.plan) ?? 'team';

/** When a running trial is over. */
export const trialOver = (row: PlanRow): Date | string | null =>
	packageOf(row.plan) ? (row.ends_at ?? row.renews_at) : row.trial_ends_at;

/** How many channels an organization may connect now. */
export function channelLimit(row: PlanRow, now = Date.now()): number {
	const plan = planInEffect(row, now);
	if (plan === 'none') return 15;
	if (plan === 'free') return 3;
	return Math.max(PACKAGES[plan === 'trial' ? trialOf(row) : plan].channels, row.channels ?? 0);
}

const DAY = 86_400_000;
/** How long a trial runs, with a card or without one. */
export const TRIAL_DAYS = 30;

/**
 * Of the trials with a card that ended in the last 30 days, how many pay now. Nobody who paid
 * once is missing, because a month lasts as long as this looks back.
 */
export function stayed(rows: PlanRow[], now = Date.now()): { ended: number; pay: number } {
	const over = rows.filter((row) => {
		if (!row.card_trial_ends_at || row.subscription_status === 'trialing') return false;
		const days = (now - new Date(row.card_trial_ends_at).getTime()) / DAY;
		return days >= 0 && days < 30;
	});
	return { ended: over.length, pay: over.filter(pays).length };
}
