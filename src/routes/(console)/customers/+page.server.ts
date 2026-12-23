import { PLANS } from '#lib/plans.ts';
import { listCustomers, type CustomerQuery } from '#lib/server/pages/customers.ts';
import { leaveEmptyPage, pageNumber, pageSize } from '#lib/server/page-number.ts';

const SORTS = ['newest', 'active', 'posts'] as const;

export async function load({ url }) {
	const query: CustomerQuery = {
		search: (url.searchParams.get('search') ?? '').trim().slice(0, 200),
		plan: PLANS.find((plan) => plan === url.searchParams.get('plan')) ?? '',
		sort: SORTS.find((sort) => sort === url.searchParams.get('sort')) ?? 'newest',
		page: pageNumber(url),
		size: pageSize(url)
	};
	const list = await listCustomers(query);
	leaveEmptyPage(url, list.customers);
	return { query, ...list };
}
