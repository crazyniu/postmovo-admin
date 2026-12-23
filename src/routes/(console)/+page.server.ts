import { loadOverview } from '#lib/server/pages/overview.ts';
import { periodOf } from '#lib/server/period.ts';

export async function load({ url }) {
	const period = periodOf(url);
	return { period, ...(await loadOverview(period)) };
}
