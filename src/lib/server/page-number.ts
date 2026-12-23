export function pageNumber(url: URL): number {
	const page = Number(url.searchParams.get('page'));
	return Number.isInteger(page) && page > 0 && page < 100_000 ? page : 1;
}
