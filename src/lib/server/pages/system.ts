import { env } from 'cloudflare:workers';
import { business } from '../business.ts';
import { jobName } from '../jobs.ts';

export interface Watched {
	name: string;
	address: string;
	status: number;
	milliseconds: number;
}

/** Asks each public address in WATCHED whether it answers, as any visitor would. */
export async function checkAddresses(): Promise<Watched[]> {
	return Promise.all(
		env.WATCHED.split(',').map(async (entry) => {
			const [name = '', address = ''] = entry.trim().split(/ (?=https:)/);
			const started = Date.now();
			const status = await fetch(address, {
				signal: AbortSignal.timeout(8000),
				headers: { 'User-Agent': 'uptime-check' },
				cf: { cacheTtl: 0 }
			}).then(
				(answer) => answer.status,
				() => 0
			);
			return { name, address, status, milliseconds: Date.now() - started };
		})
	);
}

/** The last 24 hours as "23 14", day of the month and hour in the console's time zone. */
function lastHours(timeZone: string, now = Date.now()): string[] {
	const format = new Intl.DateTimeFormat('en-GB', {
		timeZone,
		day: '2-digit',
		hour: '2-digit',
		hourCycle: 'h23'
	});
	return Array.from({ length: 24 }, (_, index) => {
		const parts = format.formatToParts(now - (23 - index) * 3_600_000);
		const of = (type: string) => parts.find((part) => part.type === type)?.value;
		return `${of('day')} ${of('hour')}`;
	});
}

export async function loadSystem() {
	const sql = await business();
	const hours = lastHours(env.TIME_ZONE);
	const [queue, failures, byHour, database] = await Promise.all([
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
			from jobs where created_at > now() - interval '23 hours' group by 1`,
		sql<{ bytes: string; version: string }[]>`
			select pg_database_size(current_database())::text as bytes,
				(select max(version)::text from schema_versions) as version`
	]);
	return {
		queue: queue.map((row) => ({ ...row, name: jobName(row.type) })),
		failures: failures.map((row) => ({ ...row, name: jobName(row.type) })),
		hours: hours.map((hour) => `${hour.slice(-2)}:00`),
		done: hours.map((hour) => byHour.find((row) => row.hour === hour)?.done ?? 0),
		failed: hours.map((hour) => byHour.find((row) => row.hour === hour)?.failed ?? 0),
		database: { bytes: Number(database[0]!.bytes), version: database[0]!.version }
	};
}
