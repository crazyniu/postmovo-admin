import { BROKEN, loadChannels } from '#lib/server/pages/channels.ts';
import { leaveEmptyPage, pageNumber } from '#lib/server/page-number.ts';
import { periodOf } from '#lib/server/period.ts';

export async function load({ url }) {
	const period = periodOf(url);
	const page = pageNumber(url, 'again');
	const channels = await loadChannels(period, page);
	leaveEmptyPage(url, channels.broken, 'again');
	return { period, ...channels, brokenPage: page, brokenSize: BROKEN };
}
