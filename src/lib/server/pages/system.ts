import { env } from 'cloudflare:workers';
import { business } from '../business.ts';
import { jobName } from '../jobs.ts';

/** The last 24 hours as "23 14", day of the month and hour in the console's time zone. */
export function lastHours(timeZone: string, now = Date.now()) {
	const format = new Intl.DateTimeFormat('en-GB', {
		timeZone,
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23'
	});
	const minute = Number(format.formatToParts(now).find((part) => part.type === 'minute')?.value);
	const from = new Date(now - minute * 60_000 - (now % 60_000) - 23 * 3_600_000);
	const hours = Array.from({ length: 24 }, (_, index) => {
		const parts = format.formatToParts(now - (23 - index) * 3_600_000);
		const of = (type: string) => parts.find((part) => part.type === type)?.value;
		return `${of('day')} ${of('hour')}`;
	});
	return { hours, from };
}

export async function loadSystem() {
	const sql = await business();
	const { hours, from } = lastHours(env.TIME_ZONE);
	const [queue, failures, byHour] = await Promise.all([
		sql<
			{
				type: string;
				waiting: number;
				late: number;
				running: number;
				done: number;
				failed: number;
			}[]
		>`
			select type,
				(count(*) filter (where status = 'pending'))::int as waiting,
				(count(*) filter (where status = 'pending' and run_at < now() - interval '10 minutes'))::int as late,
				(count(*) filter (where status = 'processing'))::int as running,
				(count(*) filter (where status = 'completed' and created_at > now() - interval '24 hours'))::int as done,
				(count(*) filter (where status = 'failed' and created_at > now() - interval '7 days'))::int as failed
			from jobs group by 1 order by 6 desc, 3 desc, 5 desc`,
		sql<{ type: string; reason: string; n: number; last: Date }[]>`
			select type,
				-- The same fault on two files is one fault.
				regexp_replace(coalesce(nullif(last_error, ''), 'No reason given'),
					'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '…', 'g') as reason,
				count(*)::int as n, max(created_at) as last
			from jobs where status = 'failed' and created_at > now() - interval '30 days'
			group by 1, 2 order by 4 desc limit 100`,
		sql<{ hour: string; done: number; failed: number }[]>`
			select to_char(created_at at time zone ${env.TIME_ZONE}, 'DD HH24') as hour,
				(count(*) filter (where status <> 'failed'))::int as done,
				(count(*) filter (where status = 'failed'))::int as failed
			from jobs where created_at >= ${from} group by 1`
	]);
	return {
		queue: queue.map((row) => ({ ...row, name: jobName(row.type) })),
		failures: failures.map((row) => ({ ...row, name: jobName(row.type) })),
		hours: hours.map((hour) => `${hour.slice(-2)}:00`),
		done: hours.map((hour) => byHour.find((row) => row.hour === hour)?.done ?? 0),
		failed: hours.map((hour) => byHour.find((row) => row.hour === hour)?.failed ?? 0)
	};
}
