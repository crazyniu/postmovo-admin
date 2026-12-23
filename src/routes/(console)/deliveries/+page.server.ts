import { listDeliveries, loadResults, RESULTS } from '#lib/server/pages/deliveries.ts';
import { leaveEmptyPage, pageNumber, pageSize } from '#lib/server/page-number.ts';
import { periodOf } from '#lib/server/period.ts';

export async function load({ url }) {
	const query = {
		result: RESULTS.find((result) => result === url.searchParams.get('result')) ?? ('' as const),
		network: (url.searchParams.get('network') ?? '').slice(0, 40),
		search: (url.searchParams.get('search') ?? '').trim().slice(0, 200),
		period: periodOf(url),
		page: pageNumber(url),
		size: pageSize(url)
	};
	const [list, results] = await Promise.all([listDeliveries(query), loadResults(query.period)]);
	leaveEmptyPage(url, list.deliveries);
	return { query, ...list, results };
}
