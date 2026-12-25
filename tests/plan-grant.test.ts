import { Database } from 'bun:sqlite';
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const source = readFileSync(
	new URL('../src/lib/server/pages/customers.ts', import.meta.url),
	'utf8'
);
const grant = source
	.match(
		/insert into organization_plans \(organization_id, plan, channels, billing_cycle, updated_at\)[\s\S]*?updated_at = excluded.updated_at[\s\S]*?\x60/
	)?.[0]
	?.slice(0, -1);
const trial = source
	.match(
		/insert into organization_plans \(organization_id, plan, channels, billing_cycle, trial_started_at, trial_ends_at, updated_at\)[\s\S]*?trial_ends_at = excluded.trial_ends_at, updated_at = excluded.updated_at[\s\S]*?\x60/
	)?.[0]
	?.slice(0, -1);
if (!grant || !trial) throw new Error('Plan mutation SQL not found');

function fixture() {
	const db = new Database(':memory:');
	db.exec(`create table organization_plans(organization_id text primary key, plan text not null default 'free',
		channels integer not null default 0, billing_cycle text not null default 'monthly',
		subscription_store text not null default '', subscription_status text not null default '',
		trial_started_at text, trial_ends_at text, updated_at text);
		insert into organization_plans (organization_id,plan,subscription_store,subscription_status)
		values ('org','team','paddle','active');`);
	return db;
}

function sql(statement: string, changes: Record<string, string>) {
	return statement
		.replace(/now\(\) \+ \$\{days\}::int \* interval '1 day'/g, "'2027-01-10'")
		.replace(/now\(\)/g, "'2027-01-01'")
		.replace(/\$\{([^}]+)\}/g, (_, key: string) => changes[key]!);
}

test('a stale plan grant cannot overwrite a newly activated subscription', () => {
	const db = fixture();
	try {
		const update = db.query(
			sql(grant, {
				organizationId: "'org'",
				'change.plan': "'agency'",
				granted: '0',
				'change.cycle': "'monthly'"
			})
		);
		for (const status of ['active', 'trialing', 'past_due']) {
			db.query('update organization_plans set subscription_status=?1').run(status);
			expect(update.all()).toEqual([]);
			expect(db.query('select plan from organization_plans').get()).toEqual({ plan: 'team' });
		}
		db.exec("update organization_plans set subscription_status='canceled', plan='free'");
		expect(update.all()).toEqual([{ organization_id: 'org' }]);
		expect(db.query('select plan from organization_plans').get()).toEqual({ plan: 'agency' });
	} finally {
		db.close();
	}
});

test('a stale trial grant cannot change running subscriptions or granted packages', () => {
	const db = fixture();
	try {
		const update = db.query(sql(trial, { organizationId: "'org'" }));
		for (const status of ['active', 'trialing', 'past_due']) {
			db.query('update organization_plans set subscription_status=?1').run(status);
			expect(update.all()).toEqual([]);
			expect(db.query('select trial_ends_at from organization_plans').get()).toEqual({
				trial_ends_at: null
			});
		}
		db.exec(
			"update organization_plans set subscription_store='', subscription_status='', plan='agency'"
		);
		expect(update.all()).toEqual([]);
		expect(db.query('select trial_ends_at from organization_plans').get()).toEqual({
			trial_ends_at: null
		});
		db.exec("update organization_plans set plan='free'");
		expect(update.all()).toEqual([{ organization_id: 'org' }]);
		expect(db.query('select trial_ends_at from organization_plans').get()).toEqual({
			trial_ends_at: '2027-01-10'
		});
	} finally {
		db.close();
	}
});
