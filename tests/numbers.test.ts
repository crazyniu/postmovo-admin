import { describe, expect, mock, test } from 'bun:test';
import { labelledDays, ticksFor } from '../src/lib/charts/scale.ts';
import {
	boughtIn,
	channelLimit,
	monthlyRevenue,
	planInEffect,
	type PlanRow
} from '../src/lib/plans.ts';

mock.module('cloudflare:workers', () => ({ env: { TIME_ZONE: 'Asia/Taipei' } }));
const { daysOf, fillDays, periodOf } = await import('../src/lib/server/period.ts');

const row = (values: Partial<PlanRow>): PlanRow => ({
	plan: 'free',
	channels: 0,
	billing_cycle: 'monthly',
	trial_ends_at: null,
	subscription_store: null,
	subscription_status: null,
	...values
});

describe('plans', () => {
	test('each channel is counted at the rate of its place', () => {
		expect(monthlyRevenue('essentials', 1, 'monthly')).toBe(6);
		expect(monthlyRevenue('essentials', 12, 'monthly')).toBe(10 * 6 + 2 * 4);
		expect(monthlyRevenue('team', 60, 'monthly')).toBe(10 * 12 + 15 * 4 + 25 * 3 + 10 * 2);
		expect(monthlyRevenue('team', 6, 'yearly')).toBe(60);
		expect(monthlyRevenue('free', 3, 'monthly')).toBe(0);
	});
	test('a paid plan outranks a trial, and an ended trial is Free', () => {
		const now = Date.parse('2026-12-23T00:00:00Z');
		expect(planInEffect(row({ trial_ends_at: '2026-12-24T00:00:00Z' }), now)).toBe('trial');
		expect(planInEffect(row({ trial_ends_at: '2026-12-22T00:00:00Z' }), now)).toBe('free');
		expect(
			planInEffect(row({ plan: 'essentials', trial_ends_at: '2026-12-24T00:00:00Z' }), now)
		).toBe('essentials');
		expect(planInEffect(row({ plan: null }), now)).toBe('free');
	});
	test('a trial has no channel limit, Free has three, a paid plan what was bought', () => {
		const now = Date.parse('2026-12-23T00:00:00Z');
		expect(channelLimit(row({ trial_ends_at: '2026-12-24T00:00:00Z' }), now)).toBeNull();
		expect(channelLimit(row({ channels: 9 }), now)).toBe(3);
		expect(channelLimit(row({ plan: 'team', channels: 9 }), now)).toBe(9);
		expect(channelLimit(row({ plan: 'essentials', channels: 0 }), now)).toBe(1);
	});
	test('a plan that was given or cancelled brings no money', () => {
		const paid = { plan: 'team', subscription_store: 'paddle' };
		expect(boughtIn(row({ ...paid, subscription_status: 'active' }))).toBe('paddle');
		expect(boughtIn(row({ ...paid, subscription_status: 'canceled' }))).toBeNull();
		expect(boughtIn(row({ plan: 'team', subscription_store: '' }))).toBeNull();
	});
	test('a plan bought in a phone app is paid too', () => {
		const paid = { plan: 'team', subscription_status: 'past_due' };
		expect(boughtIn(row({ ...paid, subscription_store: 'app_store' }))).toBe('app_store');
		expect(boughtIn(row({ ...paid, subscription_store: 'google_play' }))).toBe('google_play');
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
