import { Database } from 'bun:sqlite';
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

test('overview counts real recorded trials, not a direct-paid eligibility marker', () => {
	const source = readFileSync(
		new URL('../src/lib/server/pages/overview.ts', import.meta.url),
		'utf8'
	);
	const predicate = source.match(
		/exists \(select 1 from organization_members m join organization_plans p on p.organization_id = m.organization_id\s+where m\.user_id = u\.id and m\.role = 'owner'.*?\) as tried/s
	)?.[0];
	expect(predicate).toBeDefined();
	const db = new Database(':memory:');
	try {
		db.exec(`
			create table users(id text primary key);
			create table organization_members(user_id text, organization_id text, role text);
			create table organization_plans(organization_id text primary key, trial_started_at text,
				trial_ends_at text, card_trial_ends_at text);
			insert into users values ('direct-paid'), ('card-14'), ('card-30'), ('cardless'),
				('no-history'), ('member-only'), ('multi-owner');
			insert into organization_members values ('direct-paid','d','owner'), ('card-14','old','owner'),
				('card-30','new','owner'), ('cardless','n','owner'), ('no-history','missing','owner'),
				('member-only','old','member'), ('multi-owner','new','owner'), ('multi-owner','old','owner');
			insert into organization_plans values
				('d','2026-12-01',null,null), ('old','2026-12-05',null,'2026-12-19'),
				('new','2026-12-26',null,'2027-01-25'), ('n','2026-12-01','2026-12-15',null),
				('missing',null,null,null);
		`);
		const result = db.query(`select u.id, ${predicate} from users u order by u.id`).all();
		expect(result).toEqual([
			{ id: 'card-14', tried: 1 },
			{ id: 'card-30', tried: 1 },
			{ id: 'cardless', tried: 1 },
			{ id: 'direct-paid', tried: 0 },
			{ id: 'member-only', tried: 0 },
			{ id: 'multi-owner', tried: 1 },
			{ id: 'no-history', tried: 0 }
		]);
	} finally {
		db.close();
	}
});
