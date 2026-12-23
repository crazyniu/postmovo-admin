import { listDeliveries, PAGE_SIZE, RESULTS } from '#lib/server/pages/deliveries.ts';
import { pageNumber } from '#lib/server/page-number.ts';
import { periodOf } from '#lib/server/period.ts';

export async function load({ url }) {
	const query = {
		result: RESULTS.find((result) => result === url.searchParams.get('result')) ?? ('' as const),
		network: (url.searchParams.get('network') ?? '').slice(0, 40),
		period: periodOf(url),
		page: pageNumber(url)
	};
	return { query, size: PAGE_SIZE, ...(await listDeliveries(query)) };
}
