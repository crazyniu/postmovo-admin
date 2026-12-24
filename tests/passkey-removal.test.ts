import { Database } from 'bun:sqlite';
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

// Exercise the exact DELETE used by the account action against the real console schema.
const source = readFileSync(
	new URL('../src/routes/(console)/account/+page.server.ts', import.meta.url),
	'utf8'
);
const statement = source.match(
	/[\x60'](delete from passkey where id = \?1 and admin_id = \?2[\s\S]*?returning name)[\x60']/
)?.[1];
if (!statement) throw new Error('Passkey deletion statement was not found');
const schema = readFileSync(new URL('../migrations/0001_console.sql', import.meta.url), 'utf8');

function database(totp: string | null = null) {
	const db = new Database(':memory:');
	db.exec(schema);
	db.query(
		"insert into admin (id,email,password_hash,totp_secret,created_at,updated_at) values ('a','a@example.test','placeholder',?1,1,1),('b','b@example.test','placeholder',null,1,1)"
	).run(totp);
	for (const [id, admin] of [
		['1', 'a'],
		['2', 'a'],
		['3', 'b']
	]) {
		db.query(
			"insert into passkey(id,admin_id,name,public_key,created_at) values(?1,?2,?1,'placeholder',1)"
		).run(id!, admin!);
	}
	return db;
}

test('overlapping removals retain the final credential and respect the account', () => {
	const db = database();
	try {
		const remove = db.query(statement!);
		expect(remove.get('1', 'a')).toEqual({ name: '1' });
		expect(remove.get('2', 'a')).toBeNull();
		expect(remove.get('3', 'a')).toBeNull();
		expect(remove.get('3', 'b')).toBeNull();
	} finally {
		db.close();
	}
});

test('the final passkey can be removed when another factor remains', () => {
	const db = database('test');
	try {
		const remove = db.query(statement!);
		expect(remove.get('1', 'a')).toEqual({ name: '1' });
		expect(remove.get('2', 'a')).toEqual({ name: '2' });
	} finally {
		db.close();
	}
});
