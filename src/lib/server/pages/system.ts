import { env } from 'cloudflare:workers';
import { business } from '../business.ts';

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

export async function loadSystem() {
	const sql = await business();
	const [queue, failures, database] = await Promise.all([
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
			group by 1, 2 order by 4 desc limit 20`,
		sql<{ bytes: string; version: string }[]>`
			select pg_database_size(current_database())::text as bytes,
				(select max(version)::text from schema_versions) as version`
	]);
	return {
		queue: [...queue],
		failures: [...failures],
		database: { bytes: Number(database[0]!.bytes), version: database[0]!.version }
	};
}
