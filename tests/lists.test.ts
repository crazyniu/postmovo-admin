import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { address } from '../src/lib/address.ts';
import { pageList } from '../src/lib/page-list.ts';

describe('page numbers', () => {
	test('a short list shows every page', () => {
		expect(pageList(1, 1)).toEqual([1]);
		expect(pageList(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
	});
	test('a long list shows both ends and the pages around the open one', () => {
		expect(pageList(1, 105)).toEqual([1, 2, 3, 4, 5, 0, 105]);
		expect(pageList(50, 105)).toEqual([1, 0, 49, 50, 51, 0, 105]);
		expect(pageList(105, 105)).toEqual([1, 0, 101, 102, 103, 104, 105]);
	});
	test('every page is offered on itself, once', () => {
		for (let current = 1; current <= 30; current++) {
			const shown = pageList(current, 30).filter(Boolean);
			expect(shown).toContain(current);
			expect(new Set(shown).size).toBe(shown.length);
			expect(shown).toEqual(shown.toSorted((a, b) => a - b));
		}
	});
});

describe('addresses of a list', () => {
	const url = { pathname: '/customers', search: '?plan=team&page=3' };
	test('a change keeps the other choices', () => {
		expect(address(url, { page: 4 })).toBe('?plan=team&page=4');
		expect(address(url, { plan: '', page: null, sort: 'posts' })).toBe('?sort=posts');
	});
	test('without a choice the plain address is left', () => {
		expect(address(url, { plan: null, page: null })).toBe('/customers');
	});
});

test('nothing a visitor can load names the product', () => {
	const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
		.filter((file) => /\.(svelte|ts|css|html)$/.test(file))
		// Code of the server never reaches a browser.
		.filter((file) => !/server/.test(file))
		.map((file) => `src/${file}`);
	expect(files.length).toBeGreaterThan(40);
	const shared = readdirSync('static', { recursive: true, encoding: 'utf8' })
		.filter((file) => /\.\w+$/.test(file))
		.map((file) => `static/${file}`);
	const open = [...files, ...shared];
	const naming = open.filter((file) => /postmovo|openpost/i.test(readFileSync(file, 'utf8')));
	expect(naming).toEqual([]);
});
