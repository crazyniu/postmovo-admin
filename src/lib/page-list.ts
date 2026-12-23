/** How many rows a list can show at once. */
export const SIZES = [10, 25, 50, 100] as const;
export const USUAL_SIZE = 25;

/** The page numbers to offer, with 0 where some are left out: 1 0 4 5 6 0 20 */
export function pageList(current: number, last: number): number[] {
	if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1);
	const start = Math.max(2, Math.min(current - 1, last - 4));
	const end = Math.min(last - 1, Math.max(current + 1, 5));
	const middle = Array.from({ length: end - start + 1 }, (_, index) => start + index);
	return [1, ...(start > 2 ? [0] : []), ...middle, ...(end < last - 1 ? [0] : []), last];
}
