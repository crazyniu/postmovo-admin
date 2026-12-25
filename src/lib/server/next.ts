/** The page to open after signing in: only ever one of the console's own. */
export function afterSignIn(url: URL): string {
	const next = url.searchParams.get('next') ?? '/';
	const target = URL.canParse(next, url) ? new URL(next, url) : null;
	if (
		!target ||
		target.origin !== url.origin ||
		target.pathname.startsWith('/login') ||
		target.pathname.startsWith('//')
	) {
		return '/';
	}
	return target.pathname + target.search;
}
