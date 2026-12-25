/**
 * Fills a local database with made-up customers, so the pages can be looked at:
 *   LOCAL_DATABASE_URL=postgres://…/console bun scripts/local-data.ts
 * It empties the database first and refuses any address that is not this computer.
 */
import postgres from 'postgres';
import { TRIAL_DAYS } from '../src/lib/plans.ts';

const address = process.env.LOCAL_DATABASE_URL ?? '';
if (!['127.0.0.1', 'localhost'].includes(new URL(address).hostname)) {
	throw new Error('LOCAL_DATABASE_URL must point to a database on this computer.');
}
const sql = postgres(address, { max: 1, onnotice: () => {} });
await sql.unsafe('drop schema public cascade; create schema public;');
await sql.unsafe(await Bun.file(new URL('../tests/schema.sql', import.meta.url)).text());

// The same numbers every time.
let seed = 7;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)]!;
const DAY = 86_400_000;
const now = Date.now();
const at = (daysAgo: number) => new Date(now - daysAgo * DAY);

const FIRST = [
	'Lena',
	'Marco',
	'Aiko',
	'Sam',
	'Priya',
	'Jonas',
	'Chloe',
	'Diego',
	'Mina',
	'Tom',
	'Nadia',
	'Felix',
	'Grace',
	'Omar',
	'Ivy'
];
const LAST = [
	'Hoffmann',
	'Rossi',
	'Tanaka',
	'Price',
	'Nair',
	'Berg',
	'Martin',
	'Silva',
	'Park',
	'Baker',
	'Haddad',
	'Wolf',
	'Chen',
	'Aziz',
	'Clark'
];
const BRANDS = [
	'Studio',
	'Bakery',
	'Coffee',
	'Travel',
	'Fitness',
	'Records',
	'Books',
	'Labs',
	'Garden',
	'Films'
];
const NETWORKS = [
	'instagram',
	'instagram',
	'tiktok',
	'tiktok',
	'youtube',
	'facebook',
	'facebook',
	'threads',
	'linkedin',
	'x',
	'pinterest',
	'bluesky',
	'mastodon',
	'telegram',
	'discord',
	'googlebusiness'
];
const FAULTS: Record<string, string[]> = {
	tiktok: [
		'TikTok rejected the video because it is longer than this account allows.',
		'TikTok is limiting requests. PostMovo will try again.'
	],
	instagram: [
		'Instagram needs a JPEG image for this post.',
		'The sign-in to Instagram ended. Connect the channel again.'
	],
	default: [
		'The network did not answer in time.',
		'The sign-in to this network ended. Connect the channel again.'
	]
};

const ORIGINS: [string, string, string][] = [
	['google', 'organic', ''],
	['google', 'organic', ''],
	['google', 'organic', ''],
	['', '', ''],
	['', '', ''],
	['chatgpt', 'ai', ''],
	['tiktok', 'social', 'launch'],
	['youtube', 'social', 'launch'],
	['reddit', 'social', ''],
	['producthunt', 'referral', ''],
	['bing', 'organic', ''],
	['refer-a-friend', 'referral', ''],
	['invitation', 'referral', ''],
	['blog.example.com', 'referral', '']
];
const PHONE_ORIGINS: [string | null, string, string][] = [[null, '', '']];

/** FEW=1 makes a console in its first week: three customers, one of them with many channels. */
const FEW = Boolean(process.env.FEW);
const CUSTOMERS = FEW ? 3 : 164;
const EVERY = [
	'bluesky',
	'discord',
	'dribbble',
	'facebook',
	'instagram',
	'kick',
	'mastodon',
	'pinterest',
	'telegram',
	'threads',
	'tiktok',
	'tumblr',
	'twitch',
	'youtube'
];

const rows = {
	users: [],
	identities: [],
	signUps: [],
	sessions: [],
	organizations: [],
	members: [],
	plans: [],
	workspaces: [],
	workspaceMembers: [],
	accounts: [],
	publications: [],
	renditions: [],
	jobs: []
} as Record<string, Record<string, unknown>[]>;
for (let index = 0; index < CUSTOMERS; index++) {
	const first = pick(FIRST);
	const last = pick(LAST);
	const joined = FEW ? 1 + random() * 8 : random() ** 1.5 * 170;
	const user = `user-${index}`;
	const name = `${first} ${last}`;
	rows.users!.push({
		id: user,
		email: `${first}.${last}${index}@example.com`.toLowerCase(),
		display_name: random() < 0.9 ? name : '',
		email_verified_at: random() < 0.93 ? at(joined) : null,
		totp_enabled_at: random() < 0.2 ? at(joined / 2) : null,
		disabled_at: !FEW && index % 41 === 7 ? at(joined / 3) : null,
		created_at: at(joined)
	});
	// The first ones joined before sign-ups were recorded: nobody knows where they came from.
	const surface = random() < 0.62 ? 'web' : random() < 0.7 ? 'ios' : 'android';
	const method = pick(
		surface === 'ios' ? ['apple', 'apple', 'google'] : ['google', 'google', 'email']
	);
	const [source, medium, campaign] = surface === 'web' ? pick(ORIGINS) : pick(PHONE_ORIGINS);
	const known = joined < 120;
	rows.signUps!.push({
		user_id: user,
		surface: known ? surface : 'web',
		method: known ? method : 'email',
		source: known ? source : null,
		medium: known ? medium : '',
		campaign: known ? campaign : '',
		landing_page:
			known && surface === 'web' ? pick(['/', '/pricing', '/blog/best-time-to-post']) : '',
		country: known ? pick(['US', 'DE', 'BR', 'JP', 'TW', 'IN']) : '',
		created_at: at(joined)
	});
	if (known && method !== 'email') {
		rows.identities!.push({ id: `identity-${index}`, user_id: user, provider_id: method });
	}
	if (random() < 0.8)
		rows.sessions!.push({
			id: `session-${index}`,
			user_id: user,
			user_agent: pick([
				'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/146.0 Safari/537.36',
				'Mozilla/5.0 (iPhone; CPU iPhone OS 20_1 like Mac OS X) Version/20.1 Safari/604.1',
				'Mozilla/5.0 (Windows NT 10.0) Chrome/146.0 Edg/146.0'
			]),
			ip_address: `203.0.113.${index % 250}`,
			expires_at: at(-7),
			last_used_at: at(random() * Math.min(joined, 40)),
			created_at: at(joined)
		});
	const organization = `organization-${index}`;
	const brand = `${last} ${pick(BRANDS)}`;
	rows.organizations!.push({
		id: organization,
		name: brand,
		created_by: user,
		created_at: at(joined)
	});
	rows.members!.push({ organization_id: organization, user_id: user, role: 'owner' });
	const luck = random();
	const plan = pick(['essentials', 'essentials', 'essentials', 'team', 'team', 'agency']);
	const store = surface === 'web' ? 'paddle' : surface === 'ios' ? 'app_store' : 'google_play';
	const nothing = { channels: 0, billing_cycle: 'monthly', renews_at: null, ends_at: null };
	const bought = {
		...nothing,
		organization_id: organization,
		plan,
		billing_cycle: random() < 0.4 ? 'yearly' : 'monthly',
		trial_started_at: at(joined),
		trial_ends_at: null,
		// A few paid from the start.
		card_trial_ends_at: luck < 0.03 ? null : at(joined - TRIAL_DAYS),
		subscription_store: store,
		subscription_status: 'active'
	};
	const ended = { plan: 'free', subscription_status: 'canceled' };
	if (!FEW && index % 40 === 3) {
		// Given from the console, the first with more channels than the package has.
		rows.plans!.push({
			...bought,
			channels: index === 3 ? 25 : 0,
			plan: index === 3 ? 'team' : plan,
			trial_started_at: null,
			card_trial_ends_at: null,
			subscription_store: '',
			subscription_status: ''
		});
	} else if (!FEW && joined < TRIAL_DAYS) {
		// Still in the trial: most gave a card, some of them cancelled, some tried without one.
		const over = at(joined - TRIAL_DAYS);
		if (luck < 0.45) {
			const canceled = luck < 0.1;
			rows.plans!.push({
				...bought,
				subscription_status: 'trialing',
				card_trial_ends_at: over,
				[canceled ? 'ends_at' : 'renews_at']: over
			});
		} else if (luck < 0.55) {
			rows.plans!.push({
				...bought,
				...nothing,
				plan: 'free',
				trial_ends_at: over,
				card_trial_ends_at: null,
				subscription_store: '',
				subscription_status: ''
			});
		}
	} else if (luck < 0.3) {
		const pays = luck < 0.12;
		rows.plans!.push({
			...bought,
			...(pays ? { renews_at: at(-random() * 30) } : ended),
			...(luck < 0.01 ? { subscription_status: 'past_due' } : {})
		});
	}
	const workspace = `workspace-${index}`;
	rows.workspaces!.push({
		id: workspace,
		organization_id: organization,
		name: brand,
		created_at: at(joined)
	});
	rows.workspaceMembers!.push({ workspace_id: workspace, user_id: user, role: 'admin' });
	const channels = FEW && index === 0 ? EVERY.length : Math.floor(random() * 5);
	for (let channel = 0; channel < channels; channel++) {
		const platform = channels === EVERY.length ? EVERY[channel]! : pick(NETWORKS);
		const id = `account-${index}-${channel}`;
		const broken = random() < 0.03;
		rows.accounts!.push({
			id,
			workspace_id: workspace,
			platform,
			account_username: `@${brand.toLowerCase().replace(' ', '')}`,
			is_active: random() < 0.94,
			preflight_failure: broken ? 'auth_expired' : '',
			error_message: broken
				? 'The sign-in to this network ended. Connect the channel again.'
				: null,
			created_at: at(joined * random())
		});
		for (let post = Math.floor(random() * Math.min(joined, 60)); post > 0; post--) {
			const key = `${index}-${channel}-${post}`;
			const ran = random() * Math.min(joined, 100);
			const kind = random();
			const status =
				kind < 0.03
					? 'failed'
					: kind < 0.035
						? 'publishing'
						: kind < 0.1
							? 'scheduled'
							: 'published';
			rows.publications!.push({
				id: `publication-${key}`,
				workspace_id: workspace,
				created_by: user,
				status,
				scheduled_at: status === 'scheduled' ? at(-ran / 8) : at(ran),
				actual_run_at: status === 'scheduled' ? null : at(ran),
				created_at: at(ran + 1),
				updated_at: at(ran)
			});
			rows.renditions!.push({
				id: `rendition-${key}`,
				publication_id: `publication-${key}`,
				social_account_id: id,
				platform,
				status,
				external_url: status === 'published' ? 'https://example.com/post' : null,
				error_message: status === 'failed' ? pick(FAULTS[platform] ?? FAULTS.default!) : null,
				error_code: status === 'failed' ? 'provider_rejected' : '',
				updated_at: at(ran)
			});
		}
	}
}
for (const [type, done, failed] of [
	['publish_publication', 420, 3],
	['engagement_sync', 900, 0],
	['refresh_token', 130, 2],
	['media_analyze', 88, 4],
	['notification_email', 40, 0],
	['messages_sync', 700, 0]
] as const) {
	for (let index = 0; index < done + failed + 6; index++) {
		const status = index < done ? 'completed' : index < done + failed ? 'failed' : 'pending';
		rows.jobs!.push({
			id: `${type}-${index}`,
			type,
			status,
			run_at: at(status === 'pending' ? -random() : random() * 3),
			created_at: at(random() * 3),
			last_error:
				status === 'failed'
					? type === 'media_analyze'
						? `stage video for analysis: openat ${crypto.randomUUID()}.mp4: no such file or directory`
						: 'Token refresh failed. PostMovo will retry when the failure is temporary.'
					: ''
		});
	}
}
const tables: [string, string][] = [
	['users', 'users'],
	['user_identities', 'identities'],
	['user_sign_ups', 'signUps'],
	['user_sessions', 'sessions'],
	['organizations', 'organizations'],
	['organization_members', 'members'],
	['organization_plans', 'plans'],
	['workspaces', 'workspaces'],
	['workspace_members', 'workspaceMembers'],
	['social_accounts', 'accounts'],
	['publications', 'publications'],
	['renditions', 'renditions'],
	['jobs', 'jobs']
];
for (const [table, key] of tables) {
	const list = rows[key]!;
	for (let start = 0; start < list.length; start += 500) {
		await sql`insert into ${sql(table)} ${sql(list.slice(start, start + 500))}`;
	}
}
await sql`insert into schema_versions (version, name) values (9027, 'local')`;
console.log(
	Object.entries(rows)
		.map(([key, list]) => `${key} ${list.length}`)
		.join(', ')
);
await sql.end();
