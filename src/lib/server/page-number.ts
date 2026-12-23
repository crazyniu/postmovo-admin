import { redirect } from '@sveltejs/kit';
import { address } from '#lib/address.ts';
import { SIZES, USUAL_SIZE } from '#lib/page-list.ts';

export function pageNumber(url: URL, name = 'page'): number {
	const page = Number(url.searchParams.get(name));
	return Number.isInteger(page) && page > 0 && page < 100_000 ? page : 1;
}

export function pageSize(url: URL): number {
	const size = Number(url.searchParams.get('size'));
	return SIZES.find((offered) => offered === size) ?? USUAL_SIZE;
}

/** Leaves a page that no longer exists, for example after the last row on it is gone. */
export function leaveEmptyPage(url: URL, rows: unknown[], name = 'page'): void {
	if (rows.length === 0 && pageNumber(url, name) > 1) {
		const first = address(url, { [name]: null });
		redirect(303, first.startsWith('?') ? url.pathname + first : first);
	}
}
