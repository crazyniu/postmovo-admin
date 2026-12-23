import { env } from 'cloudflare:workers';
import { bytes } from '#lib/format.ts';
import { business } from './business.ts';

export interface Check {
	name: string;
	ok: boolean;
	/** How long the answer took. */
	milliseconds: number;
	/** What is wrong, or what is worth knowing while all is well. */
	note: string;
}

/** Asks a public address whether it answers, as any visitor would. */
async function checkAddress(name: string, address: string): Promise<Check> {
	const started = Date.now();
	const status = await fetch(address, {
		signal: AbortSignal.timeout(8000),
		headers: { 'User-Agent': 'uptime-check' },
		cf: { cacheTtl: 0 }
	}).then(
		(answer) => answer.status,
		() => 0
	);
	const ok = status >= 200 && status < 400;
	return {
		name,
		ok,
		milliseconds: Date.now() - started,
		note: ok ? '' : status ? `Answers with error ${status}` : 'Does not answer'
	};
}

/** The database, and in the same question whether the background jobs keep up. */
async function checkDatabase(): Promise<Check[]> {
	const started = Date.now();
	try {
		const sql = await business();
		const [row] = await sql<{ late: number; bytes: string; version: string }[]>`
			select (select count(*) from jobs where status = 'pending' and run_at < now() - interval '10 minutes')::int as late,
				pg_database_size(current_database())::text as bytes,
				(select max(version)::text from schema_versions) as version`;
		const milliseconds = Date.now() - started;
		const late = row!.late;
		return [
			{
				name: 'Background jobs',
				ok: late === 0,
				milliseconds: 0,
				note: late ? `${late} late by more than 10 minutes` : 'On time'
			},
			{
				name: 'Database',
				ok: true,
				milliseconds,
				note: `${bytes(Number(row!.bytes))}, version ${row!.version}`
			}
		];
	} catch (error) {
		console.error('database check', error);
		const note = 'Does not answer';
		const milliseconds = Date.now() - started;
		return [
			{ name: 'Background jobs', ok: false, milliseconds: 0, note: 'Unknown without the database' },
			{ name: 'Database', ok: false, milliseconds, note }
		];
	}
}

/** Everything customers depend on: the public addresses in WATCHED, the jobs and the database. */
export async function checkAll(): Promise<Check[]> {
	const addresses = env.WATCHED.split(',').map((entry) => {
		const [name = '', address = ''] = entry.trim().split(/ (?=https:)/);
		return checkAddress(name, address);
	});
	const [sites, inside] = await Promise.all([Promise.all(addresses), checkDatabase()]);
	return [...sites, ...inside];
}

const DAY = 86_400_000;
/** One bar of the history stands for half an hour. */
export const SLOT = 1_800_000;
const SLOTS = 48;
const KEPT = 30 * DAY;

const prepareTable = () =>
	env.STORE.prepare(
		`create table if not exists health (
			at integer not null, name text not null, ok integer not null, milliseconds integer not null,
			primary key (at, name)
		) without rowid`
	);

/** Keeps what a check found for thirty days. */
export async function keepChecks(checks: Check[], now = Date.now()): Promise<void> {
	await env.STORE.batch([
		prepareTable(),
		env.STORE.prepare('delete from health where at < ?1').bind(now - KEPT),
		...checks.map((check) =>
			env.STORE.prepare(
				'insert or replace into health (at, name, ok, milliseconds) values (?1, ?2, ?3, ?4)'
			).bind(now, check.name, check.ok ? 1 : 0, check.milliseconds)
		)
	]);
}

export interface Slot {
	/** When this half hour began. */
	at: number;
	/** Checks that found the service well, and all of them. None at all before the first check. */
	well: number;
	all: number;
	milliseconds: number;
}

export interface History {
	slots: Slot[];
	/** All kept checks, for the share of time the service was well. */
	well: number;
	all: number;
	/** The oldest of them, at most thirty days ago. */
	since: number;
}

/** The last 24 hours in half hours, and thirty days as one number, for every service. */
export async function readHistory(names: string[], now = Date.now()) {
	const start = Math.floor(now / SLOT) * SLOT - (SLOTS - 1) * SLOT;
	const [, recent, kept] = await env.STORE.batch([
		prepareTable(),
		env.STORE.prepare(
			`select name, (at - ?1) / ?2 as slot, sum(ok) as well, count(*) as n, cast(avg(milliseconds) as integer) as ms
			 from health where at >= ?1 group by 1, 2`
		).bind(start, SLOT),
		env.STORE.prepare(
			'select name, sum(ok) as well, count(*) as n, min(at) as since from health where at >= ?1 group by 1'
		).bind(now - KEPT)
	]);
	const slots = recent!.results as {
		name: string;
		slot: number;
		well: number;
		n: number;
		ms: number;
	}[];
	const totals = kept!.results as { name: string; well: number; n: number; since: number }[];
	return Object.fromEntries(
		names.map((name): [string, History] => {
			const total = totals.find((row) => row.name === name);
			const own = new Map(
				slots.filter((row) => row.name === name).map((row) => [Math.floor(row.slot), row])
			);
			return [
				name,
				{
					well: total?.well ?? 0,
					all: total?.n ?? 0,
					since: total?.since ?? now,
					slots: Array.from({ length: SLOTS }, (_, slot) => {
						const row = own.get(slot);
						return {
							at: start + slot * SLOT,
							well: row?.well ?? 0,
							all: row?.n ?? 0,
							milliseconds: row?.ms ?? 0
						};
					})
				}
			];
		})
	);
}
