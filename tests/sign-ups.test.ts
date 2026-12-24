import { describe, expect, test } from 'bun:test';
import { sourceKey, sourceName, sourceOfKey } from '../src/lib/sign-ups.ts';

describe('what brought a customer', () => {
	test('is named with how they came', () => {
		expect(sourceName('google', 'organic')).toBe('Google search');
		expect(sourceName('google', 'cpc')).toBe('Google ads');
		expect(sourceName('tiktok', 'paid_social')).toBe('TikTok ads');
		expect(sourceName('tiktok', 'social')).toBe('TikTok');
		expect(sourceName('blog.example.com', 'referral')).toBe('blog.example.com');
	});
	test('says when nobody asked, which is not the same as coming directly', () => {
		expect(sourceName(null)).toBe('Not recorded');
		expect(sourceName('')).toBe('Came directly');
	});
	test('comes back from an address as it was', () => {
		for (const [source, medium] of [
			['google', 'organic'],
			['news:letter', ''],
			['', ''],
			[null, '']
		] as const) {
			expect(sourceOfKey(sourceKey(source, medium))).toEqual({ source, medium });
		}
		for (const wrong of ['', 'google', '%:x']) expect(sourceOfKey(wrong)).toBeNull();
	});
});
