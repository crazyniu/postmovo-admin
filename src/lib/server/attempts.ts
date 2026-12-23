import { env } from 'cloudflare:workers';

const WINDOW = 15 * 60_000;

/** Counts a try and reports whether there are any left in this quarter of an hour. */
export async function mayTry(key: string, limit: number): Promise<boolean> {
	const now = Date.now();
	const row = await env.STORE.prepare(
		`insert into attempt (key, count, resets_at) values (?1, 1, ?2)
		 on conflict (key) do update set
		   count = case when resets_at < ?3 then 1 else count + 1 end,
		   resets_at = case when resets_at < ?3 then ?2 else resets_at end
		 returning count`
	)
		.bind(key, now + WINDOW, now)
		.first<{ count: number }>();
	return (row?.count ?? 1) <= limit;
}

export async function forgetTries(...keys: string[]): Promise<void> {
	await env.STORE.batch([
		...keys.map((key) => env.STORE.prepare('delete from attempt where key = ?1').bind(key)),
		env.STORE.prepare('delete from attempt where resets_at < ?1').bind(Date.now())
	]);
}
