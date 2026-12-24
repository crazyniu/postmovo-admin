/** How people sign up: on which of the three surfaces, with what, and what brought them. */
export const SURFACES = ['web', 'ios', 'android'] as const;
export type Surface = (typeof SURFACES)[number];

export const SURFACE_NAMES: Record<Surface, string> = {
	web: 'Website',
	ios: 'iPhone app',
	android: 'Android app'
};

export const METHODS = ['google', 'apple', 'email', 'sso'] as const;
export type Method = (typeof METHODS)[number];

export const METHOD_NAMES: Record<Method, string> = {
	google: 'Google',
	apple: 'Apple',
	email: 'Email',
	sso: 'Company sign-in'
};

const SOURCES: Record<string, string> = {
	'app-store': 'App Store',
	bing: 'Bing',
	bluesky: 'Bluesky',
	brave: 'Brave',
	chatgpt: 'ChatGPT',
	claude: 'Claude',
	copilot: 'Copilot',
	discord: 'Discord',
	duckduckgo: 'DuckDuckGo',
	facebook: 'Facebook',
	gemini: 'Gemini',
	github: 'GitHub',
	google: 'Google',
	'google-play': 'Google Play',
	hackernews: 'Hacker News',
	instagram: 'Instagram',
	invitation: 'Team invitation',
	linkedin: 'LinkedIn',
	perplexity: 'Perplexity',
	pinterest: 'Pinterest',
	producthunt: 'Product Hunt',
	reddit: 'Reddit',
	'refer-a-friend': 'Refer a friend',
	threads: 'Threads',
	tiktok: 'TikTok',
	x: 'X',
	yahoo: 'Yahoo',
	yandex: 'Yandex',
	youtube: 'YouTube'
};

const PAID = /^(?:cpc|ppc|ads?|paid.*)$/;

/**
 * What brought someone: "Google search", "TikTok ads", "newsletter". An empty source came
 * directly; none at all was never recorded, as for everyone who joined before it was kept.
 */
export function sourceName(source: string | null, medium = ''): string {
	if (source === null) return 'Not recorded';
	if (source === '') return 'Came directly';
	const name = SOURCES[source] ?? source;
	if (PAID.test(medium)) return `${name} ads`;
	return medium === 'organic' ? `${name} search` : name;
}

/** "With Google, from TikTok": how someone signed up, in one line. */
export function signUpLine(method: Method, source: string | null, medium: string): string {
	const how = `With ${method === 'email' ? 'email' : METHOD_NAMES[method]}`;
	if (source === null) return how;
	return source === '' ? `${how}, came directly` : `${how}, from ${sourceName(source, medium)}`;
}

/** The source and medium of a sign-up as one value for an address: "google:organic". */
export const sourceKey = (source: string | null, medium: string): string =>
	source === null
		? 'unknown'
		: source === ''
			? 'direct'
			: `${encodeURIComponent(source)}:${medium}`;

export function sourceOfKey(key: string): { source: string | null; medium: string } | null {
	if (key === 'unknown') return { source: null, medium: '' };
	if (key === 'direct') return { source: '', medium: '' };
	const cut = key.indexOf(':');
	if (cut < 1) return null;
	try {
		return { source: decodeURIComponent(key.slice(0, cut)), medium: key.slice(cut + 1) };
	} catch {
		return null;
	}
}

const countries = new Intl.DisplayNames('en', { type: 'region' });
export function countryName(code: string): string {
	try {
		return countries.of(code) ?? code;
	} catch {
		return code;
	}
}
