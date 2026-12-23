import { fail, type Actions, type RequestEvent } from '@sveltejs/kit';
import { PLAN_NAMES } from '#lib/plans.ts';
import { record } from '#lib/server/events.ts';
import {
	extendTrial,
	givePlan,
	loadCustomer,
	POSTS,
	setDisabled,
	signOutCustomer,
	type PlanChange
} from '#lib/server/pages/customers.ts';
import { leaveEmptyPage, pageNumber } from '#lib/server/page-number.ts';
import { visitorOf } from '#lib/server/session.ts';

export async function load({ params, url }) {
	const page = pageNumber(url, 'posts');
	const customer = await loadCustomer(params.id, page);
	leaveEmptyPage(url, customer.posts, 'posts');
	return { ...customer, postsPage: page, postsSize: POSTS };
}

function planChange(form: FormData): PlanChange | null {
	const plan = form.get('plan');
	const channels = Number(form.get('channels') ?? 1);
	if (plan !== 'free' && plan !== 'essentials' && plan !== 'team') return null;
	if (!Number.isInteger(channels) || channels < 0 || channels > 1000) return null;
	return { plan, channels, cycle: form.get('cycle') === 'yearly' ? 'yearly' : 'monthly' };
}

async function changeAccess(event: RequestEvent, disabled: boolean) {
	const user = await setDisabled(event.params.id ?? '', disabled);
	if (!user) return fail(404, { error: 'This customer does not exist any more.' });
	await record(event.locals.admin, visitorOf(event), {
		action: disabled ? 'customer-disabled' : 'customer-enabled',
		target: user.email,
		targetId: event.params.id ?? ''
	});
	return {
		done: disabled
			? 'The account is disabled and signed out everywhere.'
			: 'The account is enabled. The customer can sign in again.'
	};
}

export const actions: Actions = {
	plan: async (event) => {
		const form = await event.request.formData();
		const id = String(form.get('organization') ?? '');
		const change = planChange(form);
		if (!change) return fail(400, { error: 'Choose a plan and between 1 and 1,000 channels.' });
		const organization = await givePlan(id, change);
		if (!organization) {
			return fail(409, { error: 'Paddle collects for this plan. Change the subscription there.' });
		}
		const name = PLAN_NAMES[change.plan];
		const detail =
			change.plan === 'free'
				? name
				: `${name}, ${change.channels} ${change.channels === 1 ? 'channel' : 'channels'}`;
		await record(event.locals.admin, visitorOf(event), {
			action: 'plan-given',
			target: organization.name,
			targetId: event.params.id ?? '',
			detail
		});
		return { done: `${organization.name} is now on ${detail}.` };
	},

	trial: async (event) => {
		const form = await event.request.formData();
		const days = Number(form.get('days'));
		if (!Number.isInteger(days) || days < 1 || days > 365) {
			return fail(400, { error: 'A trial runs between 1 and 365 days.' });
		}
		const organization = await extendTrial(String(form.get('organization') ?? ''), days);
		if (!organization) return fail(404, { error: 'This organization does not exist any more.' });
		const length = `${days} ${days === 1 ? 'day' : 'days'}`;
		await record(event.locals.admin, visitorOf(event), {
			action: 'trial-extended',
			target: organization.name,
			targetId: event.params.id ?? '',
			detail: `${length} from now`
		});
		return { done: `The trial of ${organization.name} runs for ${length} from now.` };
	},

	disable: (event) => changeAccess(event, true),
	enable: (event) => changeAccess(event, false),

	signOut: async (event) => {
		const ended = await signOutCustomer(event.params.id ?? '');
		if (!ended) return fail(404, { error: 'This customer does not exist any more.' });
		await record(event.locals.admin, visitorOf(event), {
			action: 'customer-signed-out',
			target: ended.email,
			targetId: event.params.id ?? '',
			detail: `${ended.count} ${ended.count === 1 ? 'session' : 'sessions'}`
		});
		return { done: 'The customer is signed out on every device.' };
	}
};
