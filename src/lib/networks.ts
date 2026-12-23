const NAMES: Record<string, string> = {
	bluesky: 'Bluesky',
	devto: 'DEV',
	discord: 'Discord',
	dribbble: 'Dribbble',
	facebook: 'Facebook',
	googlebusiness: 'Google Business',
	hashnode: 'Hashnode',
	instagram: 'Instagram',
	kick: 'Kick',
	lemmy: 'Lemmy',
	linkedin: 'LinkedIn',
	listmonk: 'listmonk',
	mastodon: 'Mastodon',
	nostr: 'Nostr',
	peertube: 'PeerTube',
	piefed: 'PieFed',
	pinterest: 'Pinterest',
	pixelfed: 'Pixelfed',
	slack: 'Slack',
	snapchat: 'Snapchat',
	telegram: 'Telegram',
	threads: 'Threads',
	tiktok: 'TikTok',
	tumblr: 'Tumblr',
	twitch: 'Twitch',
	whatsapp: 'WhatsApp',
	whop: 'Whop',
	wordpress: 'WordPress',
	x: 'X',
	youtube: 'YouTube'
};

const WITHOUT_LOGO = new Set(['googlebusiness']);

export const networkName = (network: string): string =>
	NAMES[network] ?? network.charAt(0).toUpperCase() + network.slice(1);

/** The address of the network's one-colour mark, if there is one. */
export const networkMark = (network: string): string | null =>
	network in NAMES && !WITHOUT_LOGO.has(network) ? `/networks/${network}.svg` : null;
