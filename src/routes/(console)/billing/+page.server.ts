import { GROUPS, loadBilling } from '#lib/server/pages/billing.ts';
import { leaveEmptyPage, pageNumber, pageSize } from '#lib/server/page-number.ts';

export async function load({ url }) {
	const query = {
		group: GROUPS.find((group) => group === url.searchParams.get('group')) ?? ('' as const),
		page: pageNumber(url),
		size: pageSize(url)
	};
	const billing = await loadBilling(query);
	leaveEmptyPage(url, billing.organizations);
	return { query, ...billing };
}
