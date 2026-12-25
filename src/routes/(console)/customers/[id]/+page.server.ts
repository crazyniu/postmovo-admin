import { error, fail, redirect, type Actions, type RequestEvent } from '@sveltejs/kit';
import { PACKAGES, packageOf, PLAN_NAMES } from '#lib/plans.ts';
import { deletedHere, record } from '#lib/server/events.ts';
import {
	extendTrial,
	givePlan,
	keepAccount,
	loadCustomer,
	POSTS,
	requestDeletion,
	setDisabled,
	signOutCustomer,
	type DeletionRefusal,
	type PlanChange
} from '#lib/server/pages/customers.ts';
import { leaveEmptyPage, pageNumber } from '#lib/server/page-number.ts';
import { visitorOf } from '#lib/server/session.ts';

export async function load({ params, url }) {
	const page = pageNumber(url, 'posts');
	const customer = await loadCustomer(params.id, page);
	if (!customer) {
		if (await deletedHere(params.id)) redirect(303, '/customers?deleted=1');
		error(404, 'This customer does not exist. They may have deleted their account.');
	}
	leaveEmptyPage(url, customer.posts, 'posts');
	return { ...customer, postsPage: page, postsSize: POSTS };
}

function planChange(form: FormData): PlanChange | null {
	const asked = String(form.get('plan') ?? '');
	const plan = asked === 'free' ? asked : packageOf(asked);
	const channels = Number(form.get('channels') ?? 0);
	if (!plan) return null;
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

const DELETION_REFUSED: Record<DeletionRefusal, [status: number, words: string]> = {
	gone: [404, 'This customer does not exist any more.'],
	'other-email': [400, 'That is not the email address of this account.'],
	administrator: [409, 'This account administers the app and cannot be deleted here.'],
	active_billing: [409, 'A subscription still renews. Cancel it in Paddle first.']
};

export const actions: Actions = {
	plan: async (event) => {
		const form = await event.request.formData();
		const id = String(form.get('organization') ?? '');
		const change = planChange(form);
		if (!change) return fail(400, { error: 'Choose a plan and at most 1,000 channels.' });
		const organization = await givePlan(id, change);
		if (!organization) {
			return fail(409, { error: 'A subscription runs. Change it where it was bought.' });
		}
		const name = PLAN_NAMES[organization.plan];
		const detail =
			change.plan === 'free'
				? name
				: `${name}, ${Math.max(PACKAGES[change.plan].channels, change.channels)} channels`;
		await record(event.locals.admin, visitorOf(event), {
			action: 'plan-given',
			target: organization.name,
			targetId: event.params.id ?? '',
			detail
		});
		return {
			done:
				organization.plan === 'none'
					? `${organization.name} has no plan now.`
					: `${organization.name} is now on ${detail}.`
		};
	},

	trial: async (event) => {
		const form = await event.request.formData();
		const days = Number(form.get('days'));
		if (!Number.isInteger(days) || days < 1 || days > 365) {
			return fail(400, { error: 'A trial runs between 1 and 365 days.' });
		}
		const organization = await extendTrial(String(form.get('organization') ?? ''), days);
		if (!organization) return fail(404, { error: 'This organization does not exist any more.' });
		if ('refusal' in organization) {
			return fail(409, {
				error: 'A package or subscription already runs. This trial cannot be given.'
			});
		}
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

	delete: async (event) => {
		const form = await event.request.formData();
		const asked = await requestDeletion(event.params.id ?? '', String(form.get('email') ?? ''));
		if ('refusal' in asked) {
			const [status, words] = DELETION_REFUSED[asked.refusal];
			return fail(status, { error: words });
		}
		await record(event.locals.admin, visitorOf(event), {
			action: 'customer-deletion-requested',
			target: asked.email,
			targetId: event.params.id ?? ''
		});
		return { done: 'The account is locked. The app deletes it within a minute.' };
	},

	keep: async (event) => {
		const user = await keepAccount(event.params.id ?? '');
		if (!user) return fail(404, { error: 'The app has already deleted this account.' });
		await record(event.locals.admin, visitorOf(event), {
			action: 'customer-kept',
			target: user.email,
			targetId: event.params.id ?? ''
		});
		return { done: 'The account stays. It is still disabled.' };
	},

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
