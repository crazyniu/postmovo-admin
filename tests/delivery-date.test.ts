import { Database } from 'bun:sqlite';
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const pages = ['channels', 'customers', 'deliveries', 'overview'] as const;
const instances = [1, 2, 2, 1];

test('every delivery date prefers the actual rendition publication time', () => {
	const db = new Database(':memory:');
	try {
		db.exec(`
			create table publications(id integer, actual_run_at text, scheduled_at text);
			create table renditions(id integer, publication_id integer, status text, published_at text, updated_at text);
			insert into publications values(1, '2026-12-01', '2026-11-30'),(2, null, '2026-12-10');
			insert into renditions values
			 (1, 1, 'published', '2026-12-01', '2026-12-05'),
			 (2, 1, 'published', '2026-12-02', '2026-12-05'),
			 (3, 1, 'published', null, '2026-12-05'),
			 (4, 1, 'failed', '2026-12-03', '2026-12-05'),
			 (5, 2, 'scheduled', null, '2026-12-06'),
			 (6, 2, 'published', null, '2026-12-06');
		`);
		for (const [i, page] of pages.entries()) {
			const source = readFileSync(
				new URL(`../src/lib/server/pages/${page}.ts`, import.meta.url),
				'utf8'
			);
			const expressions =
				source.match(
					/coalesce\((?:case when r\.status = 'published' then r\.published_at end, )?p\.actual_run_at, (?:p\.scheduled_at, )?r\.updated_at\)/g
				) ?? [];
			expect(expressions).toHaveLength(instances[i]!);
			for (const expr of expressions) {
				const fallback = expr.includes('p.scheduled_at') ? '2026-12-10' : '2026-12-06';
				const rows = db
					.query(
						`select ${expr} as at from renditions r join publications p on p.id = r.publication_id order by r.id`
					)
					.all();
				expect(rows).toEqual(
					['2026-12-01', '2026-12-02', '2026-12-01', '2026-12-01', fallback, fallback].map(
						(at) => ({ at })
					)
				);
			}
		}
	} finally {
		db.close();
	}
});

test('fixture and restricted console read grants include the timestamp', () => {
	const grants = readFileSync(new URL('../db/console-role.sql', import.meta.url), 'utf8');
	const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
	expect(grants).toMatch(
		/grant select \([^;]*\bpublished_at\b[^;]*\)\s+on renditions to postmovo_console;/
	);
	expect(schema).toMatch(/create table renditions \([^;]*published_at timestamptz[^;]*\);/);
});
