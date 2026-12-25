import { describe, expect, mock, test } from 'bun:test';
import { labelledDays, ticksFor } from '../src/lib/charts/scale.ts';
import {
	boughtIn,
	channelLimit,
	monthlyRevenue,
	planInEffect,
	stayed,
	trialOf,
	trialOver,
	type PlanRow
} from '../src/lib/plans.ts';

mock.module('cloudflare:workers', () => ({ env: { TIME_ZONE: 'Asia/Taipei' } }));
const { daysOf, fillDays, periodOf } = await import('../src/lib/server/period.ts');

const row = (values: Partial<PlanRow>): PlanRow => ({
	plan: 'free',
	channels: 0,
	billing_cycle: 'monthly',
	trial_started_at: null,
	trial_ends_at: null,
	card_trial_ends_at: null,
	subscription_store: null,
	subscription_status: null,
	renews_at: null,
	ends_at: null,
	free_ended: false,
	...values
});
const now = Date.parse('2027-02-01T00:00:00Z');
const bought = (values: Partial<PlanRow>): PlanRow =>
	row({ plan: 'team', subscription_store: 'paddle', subscription_status: 'active', ...values });

describe('plans', () => {
	test('a package brings its price, a year ten months of it', () => {
		expect(monthlyRevenue(bought({ plan: 'essentials' }))).toBe(19);
		expect(monthlyRevenue(bought({ plan: 'team', channels: 40 }))).toBe(39);
		expect(monthlyRevenue(bought({ plan: 'agency', billing_cycle: 'yearly' }))).toBe(82.5);
		expect(monthlyRevenue(bought({ subscription_status: 'past_due' }))).toBe(39);
	});
	test('a trial and a plan that was given or cancelled bring no money', () => {
		expect(monthlyRevenue(bought({ subscription_status: 'trialing' }))).toBe(0);
		expect(monthlyRevenue(bought({ subscription_status: 'canceled' }))).toBe(0);
		expect(monthlyRevenue(row({ plan: 'agency', subscription_store: '' }))).toBe(0);
	});
	test('a trial is one with or without a card', () => {
		const card = bought({
			plan: 'essentials',
			subscription_status: 'trialing',
			renews_at: '2027-02-09T00:00:00Z'
		});
		expect(planInEffect(card, now)).toBe('trial');
		expect(trialOf(card)).toBe('essentials');
		expect(trialOver(card)).toBe('2027-02-09T00:00:00Z');
		const free = row({ trial_ends_at: '2027-02-03T00:00:00Z' });
		expect(planInEffect(free, now)).toBe('trial');
		expect(trialOf(free)).toBe('team');
		expect(trialOver(free)).toBe('2027-02-03T00:00:00Z');
	});
	test('without a package an organization is on Free, or on nothing once that plan ended', () => {
		expect(planInEffect(row({ plan: null }), now)).toBe('free');
		expect(planInEffect(row({ trial_ends_at: '2027-01-30T00:00:00Z' }), now)).toBe('free');
		expect(planInEffect(row({ free_ended: true }), now)).toBe('none');
		expect(planInEffect(row({ plan: 'agency', free_ended: true }), now)).toBe('agency');
	});
	test('a plan connects its channels, or more when they were granted', () => {
		expect(channelLimit(row({ free_ended: true }), now)).toBe(15);
		expect(channelLimit(row({ channels: 9 }), now)).toBe(3);
		expect(channelLimit(row({ trial_ends_at: '2027-02-03T00:00:00Z' }), now)).toBe(15);
		expect(channelLimit(row({ plan: 'essentials' }), now)).toBe(5);
		expect(channelLimit(row({ plan: 'essentials', channels: 8 }), now)).toBe(8);
		expect(channelLimit(bought({ plan: 'agency', subscription_status: 'trialing' }), now)).toBe(
			100
		);
	});
	test('a subscription runs during its trial too, whichever store sold it', () => {
		expect(boughtIn(bought({ subscription_status: 'trialing' }))).toBe('paddle');
		expect(boughtIn(bought({ subscription_store: 'app_store' }))).toBe('app_store');
		expect(boughtIn(bought({ subscription_status: 'canceled' }))).toBeNull();
		expect(boughtIn(row({ plan: 'team', subscription_store: '' }))).toBeNull();
	});
	test('who stayed is counted over the trials that ended in the last 30 days', () => {
		const over = (date: string, values: Partial<PlanRow> = {}) =>
			bought({
				trial_started_at: '2026-12-10T00:00:00Z',
				card_trial_ends_at: `${date}T00:00:00Z`,
				...values
			});
		const left = { subscription_status: 'canceled', plan: 'free' };
		expect(
			stayed(
				[
					over('2027-01-24'),
					over('2027-01-19', left),
					over('2027-01-29', left),
					// Still running, over but not heard of yet, and long over.
					over('2027-02-20', { subscription_status: 'trialing' }),
					over('2027-01-31', { subscription_status: 'trialing' }),
					over('2026-12-20'),
					// Paid from the start, moved to another organization, and never gave a card.
					bought({ trial_started_at: '2026-12-25T00:00:00Z' }),
					row({ trial_started_at: '2026-12-25T00:00:00Z' }),
					row({ trial_started_at: '2026-12-25T00:00:00Z', trial_ends_at: '2027-01-24T00:00:00Z' })
				],
				now
			)
		).toEqual({ ended: 3, pay: 1 });
	});
});

describe('days', () => {
	test('follow the time zone of the console', () => {
		// 17:00 UTC is already the next day in Taipei.
		const days = daysOf(3, Date.parse('2026-12-31T17:00:00Z'));
		expect(days).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
	});
	test('without a row are zero', () => {
		expect(fillDays(['a', 'b', 'c'], [{ day: 'b', n: 4 }])).toEqual([0, 4, 0]);
	});
	test('come only in the offered periods', () => {
		const of = (days: string) => periodOf(new URL(`https://console.test/?days=${days}`));
		expect([of('7'), of('90'), of('5000'), of('x')]).toEqual([7, 90, 30, 30]);
	});
});

describe('chart axes', () => {
	test('start at zero, reach the highest number and never show half posts', () => {
		for (const highest of [0, 1, 2, 3, 7, 49, 130, 999, 12_345]) {
			const ticks = ticksFor(highest);
			expect(ticks[0]).toBe(0);
			expect(ticks.at(-1)!).toBeGreaterThanOrEqual(highest);
			expect(ticks.every(Number.isInteger)).toBe(true);
			expect(ticks.length).toBeGreaterThan(1);
			expect(ticks.length).toBeLessThanOrEqual(6);
		}
	});
	test('always label today', () => {
		for (const width of [120, 300, 700]) expect(labelledDays(30, width).has(29)).toBe(true);
	});
});
