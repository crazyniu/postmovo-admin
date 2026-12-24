import { PLANS } from '#lib/plans.ts';
import { METHODS, SURFACES } from '#lib/sign-ups.ts';
import {
	countCustomers,
	listCustomers,
	listSources,
	STATES,
	type CustomerQuery
} from '#lib/server/pages/customers.ts';
import { leaveEmptyPage, pageNumber, pageSize } from '#lib/server/page-number.ts';

const SORTS = ['newest', 'active', 'posts'] as const;

export async function load({ url }) {
	const query: CustomerQuery = {
		search: (url.searchParams.get('search') ?? '').trim().slice(0, 200),
		state: STATES.find((state) => state === url.searchParams.get('state')) ?? '',
		plan: PLANS.find((plan) => plan === url.searchParams.get('plan')) ?? '',
		via: [...SURFACES, ...METHODS].find((via) => via === url.searchParams.get('via')) ?? '',
		source: (url.searchParams.get('source') ?? '').slice(0, 200),
		sort: SORTS.find((sort) => sort === url.searchParams.get('sort')) ?? 'newest',
		page: pageNumber(url),
		size: pageSize(url)
	};
	const [list, counts, sources] = await Promise.all([
		listCustomers(query),
		countCustomers(),
		listSources()
	]);
	leaveEmptyPage(url, list.customers);
	return { query, ...list, counts, sources };
}
