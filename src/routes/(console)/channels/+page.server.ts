import { loadChannels } from '#lib/server/pages/channels.ts';
import { periodOf } from '#lib/server/period.ts';

export async function load({ url }) {
	const period = periodOf(url);
	return { period, ...(await loadChannels(period)) };
}
