import { Database } from 'bun:sqlite';
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

test('filter by the sign-up website and method includes the legacy rows shown with those defaults', () => {
	const source = readFileSync(
		new URL('../src/lib/server/pages/customers.ts', import.meta.url),
		'utf8'
	);
	const predicate = source
		.match(/const via = query\.via\s*\? sql\x60([^\x60]+)\x60/)?.[1]
		?.replace('${query.via}', '?1');
	expect(predicate).toBeDefined();
	const db = new Database(':memory:');
	try {
		db.exec(`
			create table users(id text primary key);
			create table user_sign_ups(user_id text primary key, surface text, method text);
			insert into users values ('legacy'), ('web-google'), ('android-email'), ('ios-apple');
			insert into user_sign_ups values ('web-google', 'web', 'google'),
				('android-email', 'android', 'email'), ('ios-apple', 'ios', 'apple');
		`);
		const matching = (via: string) =>
			db
				.query(`select u.id from users u
			left join user_sign_ups s on s.user_id = u.id where ${predicate} order by u.id`)
				.all(via);
		expect(matching('web')).toEqual([{ id: 'legacy' }, { id: 'web-google' }]);
		expect(matching('email')).toEqual([{ id: 'android-email' }, { id: 'legacy' }]);
		expect(matching('google')).toEqual([{ id: 'web-google' }]);
		expect(matching('android')).toEqual([{ id: 'android-email' }]);
		expect(matching('ios')).toEqual([{ id: 'ios-apple' }]);
	} finally {
		db.close();
	}
});
