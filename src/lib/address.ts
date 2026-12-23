/** The present page with some search parameters changed. An empty value takes one out. */
export function address(
	url: { search: string; pathname: string },
	changes: Record<string, string | number | null>
): string {
	const query = new URLSearchParams(url.search);
	for (const [name, value] of Object.entries(changes)) {
		if (value === null || value === '') query.delete(name);
		else query.set(name, String(value));
	}
	return query.size ? `?${query}` : url.pathname;
}
