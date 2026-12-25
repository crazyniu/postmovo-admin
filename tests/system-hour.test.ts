import { Database } from 'bun:sqlite';
import { expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';

mock.module('cloudflare:workers', () => ({ env: { TIME_ZONE: 'Asia/Taipei' } }));
const { lastHours } = await import('../src/lib/server/pages/system.ts');

test('the first displayed calendar-hour bin includes its beginning', () => {
	const source = readFileSync(
		new URL('../src/lib/server/pages/system.ts', import.meta.url),
		'utf8'
	);
	const now = Date.parse('2026-12-25T04:45:00Z');
	const { hours, from } = lastHours('Asia/Taipei', now);
	expect(hours).toHaveLength(24);
	expect(hours[0]).toBe('24 13');
	expect(hours.at(-1)).toBe('25 12');
	expect(from.toISOString()).toBe('2026-12-24T05:00:00.000Z');
	const predicate = source
		.match(/from jobs where (created_at >= \$\{from\}) group by 1/)?.[1]
		?.replace('${from}', '?1');
	expect(predicate).toBeDefined();
	const db = new Database(':memory:');
	try {
		db.exec(`create table jobs(created_at text);
			insert into jobs values ('2026-12-24T04:59:59.999Z'),('2026-12-24T05:00:00.000Z'),
			('2026-12-24T05:30:00.000Z'),('2026-12-24T05:45:00.000Z');`);
		expect(
			db.query(`select count(*) as n from jobs where ${predicate}`).get(from.toISOString())
		).toEqual({ n: 3 });
		expect(
			db
				.query('select count(*) as n from jobs where created_at > ?1')
				.get(new Date(now - 23 * 3_600_000).toISOString())
		).toEqual({ n: 0 });
	} finally {
		db.close();
	}
});
test('hour boundary follows a non-whole-hour local offset', () => {
	const now = Date.parse('2026-12-25T04:45:12.345Z');
	const { hours, from } = lastHours('Asia/Kolkata', now);
	expect(hours[0]).toBe('24 11');
	expect(hours.at(-1)).toBe('25 10');
	expect(from.toISOString()).toBe('2026-12-24T05:30:00.000Z');
});
