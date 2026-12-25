import { env } from 'cloudflare:workers';
import {
	boughtIn,
	channelLimit,
	PACKAGES,
	planInEffect,
	trialOf,
	trialOver,
	type PackageId,
	type PlanId,
	type PlanRow,
	type Store
} from '#lib/plans.ts';
import { sourceKey, sourceOfKey, type Method, type Surface } from '#lib/sign-ups.ts';
import { business, type Business } from '../business.ts';
import { daysOf, fillDays } from '../period.ts';

/** Posts on one page of a customer's own list. */
export const POSTS = 8;
/** Days in the chart of a customer's posts. */
export const CHART_DAYS = 30;

/** Groups of customers a list can show. */
export const STATES = ['paying', 'active', 'silent', 'disabled'] as const;
export type CustomerState = (typeof STATES)[number];

export interface CustomerQuery {
	search: string;
	state: CustomerState | '';
	plan: PlanId | '';
	/** The surface or the sign-in someone signed up with. */
	via: Surface | Method | '';
	/** What brought them, as sourceKey writes it. */
	source: string;
	sort: 'newest' | 'active' | 'posts';
	page: number;
	size: number;
}

/** How someone signed up. The source is null when it was not recorded. */
export interface SignUp {
	surface: Surface;
	method: Method;
	source: string | null;
	medium: string;
}

/**
 * What brought someone, from the row s of user_sign_ups. The phones' stores do not say what led to
 * them, so the store itself is the source of a sign-up in an app.
 */
export const sourceIn = (sql: Business) => sql`
	(case when s.source is null and s.surface = 'ios' then 'app-store'
	      when s.source is null and s.surface = 'android' then 'google-play' else s.source end)`;

/** Whether the Free plan had ended when the organization o was made. */
const freeEnded = (sql: Business) =>
	sql`coalesce(o.created_at >= ${env.FREE_PLAN_ENDS || null}::timestamptz, false)`;

/** The columns of a PlanRow, from an organization o and its plan p. */
export const planColumns = (sql: Business) => sql`
	p.plan, p.channels, p.billing_cycle, p.trial_started_at, p.trial_ends_at, p.card_trial_ends_at,
	p.subscription_store, p.subscription_status, p.renews_at, p.ends_at, ${freeEnded(sql)} as free_ended`;

/** The plan in effect of the organizations a person owns, the largest one, as planInEffect does. */
export const planOf = (sql: Business) => sql`
	(select coalesce((array['none', 'free', 'trial', 'essentials', 'team', 'agency'])[max(rank)], 'free')
	 from (
		select case when p.plan <> 'free' and p.subscription_status = 'trialing' then 3
		            when p.plan = 'agency' then 6 when p.plan = 'team' then 5 when p.plan = 'essentials' then 4
		            when p.trial_ends_at > now() then 3
		            when ${freeEnded(sql)} then 1 else 2 end as rank
		from organization_members m join organizations o on o.id = m.organization_id
		left join organization_plans p on p.organization_id = o.id
		where m.user_id = u.id and m.role = 'owner'
	 ) ranked)`;

/** Where the running subscription of a person's own organization was bought, or null. */
const storeOf = (sql: Business) => sql`
	(select p.subscription_store from organization_members m
	 join organization_plans p on p.organization_id = m.organization_id
	 where m.user_id = u.id and m.role = 'owner' and p.subscription_store <> ''
	   and p.subscription_status in ('active', 'trialing', 'past_due')
	 order by p.plan desc limit 1)`;

/** Whether a person's own organization pays now. A trial with a card does not yet. */
export const paysNow = (sql: Business) => sql`
	exists (select 1 from organization_members m
	 join organization_plans p on p.organization_id = m.organization_id
	 where m.user_id = u.id and m.role = 'owner' and p.subscription_store <> ''
	   and p.subscription_status in ('active', 'past_due'))`;

const lastActive = (sql: Business) => sql`
	(select max(coalesce(s.last_used_at, s.created_at)) from user_sessions s where s.user_id = u.id)`;

/** Who belongs to a group: pays, used the app this week, never sent a post, or was locked out. */
const inState = (sql: Business, state: CustomerState) =>
	({
		paying: paysNow(sql),
		active: sql`${lastActive(sql)} > now() - interval '7 days'`,
		silent: sql`not exists (select 1 from publications p where p.created_by = u.id and p.status = 'published')`,
		disabled: sql`u.disabled_at is not null`
	})[state];

/** The numbers above the list; they count everyone, whatever the list shows. */
export async function countCustomers() {
	const sql = await business();
	const [row] = await sql<
		{
			everyone: number;
			added: number;
			active: number;
			silent: number;
			disabled: number;
			paying: number;
			trial: number;
			phone: number;
		}[]
	>`
		select count(*)::int as everyone,
			(count(*) filter (where created_at > now() - interval '30 days'))::int as added,
			(count(*) filter (where active))::int as active,
			(count(*) filter (where silent))::int as silent,
			(count(*) filter (where disabled))::int as disabled,
			(count(*) filter (where paying))::int as paying,
			(count(*) filter (where plan = 'trial'))::int as trial,
			(count(*) filter (where surface in ('ios', 'android')))::int as phone
		from (
			select u.created_at, ${planOf(sql)} as plan, ${inState(sql, 'active')} as active,
				${inState(sql, 'silent')} as silent, ${inState(sql, 'disabled')} as disabled,
				${paysNow(sql)} as paying, s.surface
			from users u left join user_sign_ups s on s.user_id = u.id
		) people`;
	return row!;
}

/** The sources customers came from, those with the most first, to choose one from. */
export async function listSources(): Promise<string[]> {
	const sql = await business();
	const rows = await sql<{ source: string | null; medium: string }[]>`
		select ${sourceIn(sql)} as source, coalesce(s.medium, '') as medium
		from users u left join user_sign_ups s on s.user_id = u.id
		group by 1, 2 order by count(*) desc, 1, 2 limit 50`;
	return rows.map((row) => sourceKey(row.source, row.medium));
}

export async function listCustomers(query: CustomerQuery) {
	const sql = await business();
	const like = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`;
	const matches = query.search
		? sql`(u.email::text ilike ${like} or u.display_name ilike ${like} or exists (
				select 1 from workspace_members m join workspaces w on w.id = m.workspace_id
				where m.user_id = u.id and w.name ilike ${like}))`
		: sql`true`;
	const onPlan = query.plan ? sql`${planOf(sql)} = ${query.plan}` : sql`true`;
	const belongs = query.state ? inState(sql, query.state) : sql`true`;
	const via = query.via
		? sql`${query.via} in (coalesce(s.surface, 'web'), coalesce(s.method, 'email'))`
		: sql`true`;
	const wanted = sourceOfKey(query.source);
	const from = wanted
		? sql`(${sourceIn(sql)} is not distinct from ${wanted.source} and coalesce(s.medium, '') = ${wanted.medium})`
		: sql`true`;
	const order = {
		newest: sql`created_at desc`,
		active: sql`last_active_at desc nulls last, created_at desc`,
		posts: sql`posts desc, created_at desc`
	}[query.sort];

	const rows = await sql<
		(SignUp & {
			id: string;
			email: string;
			display_name: string;
			avatar_url: string;
			created_at: Date;
			disabled_at: Date | null;
			deletion_requested_at: Date | null;
			last_active_at: Date | null;
			plan: PlanId;
			store: Store | null;
			channels: number;
			networks: string | null;
			posts: number;
			total: number;
		})[]
	>`
		select * from (
			select u.id, u.email::text, u.display_name, u.avatar_url, u.created_at, u.disabled_at, u.deletion_requested_at,
				${lastActive(sql)} as last_active_at,
				${planOf(sql)} as plan, ${storeOf(sql)} as store,
				coalesce(s.surface, 'web') as surface, coalesce(s.method, 'email') as method, ${sourceIn(sql)} as source,
				coalesce(s.medium, '') as medium,
				(select count(*) from social_accounts a join workspace_members m on m.workspace_id = a.workspace_id
				  where m.user_id = u.id and a.is_active)::int as channels,
				(select string_agg(distinct a.platform, ',') from social_accounts a
				  join workspace_members m on m.workspace_id = a.workspace_id
				  where m.user_id = u.id and a.is_active) as networks,
				(select count(*) from publications p where p.created_by = u.id and p.status = 'published')::int as posts,
				(count(*) over ())::int as total
			from users u left join user_sign_ups s on s.user_id = u.id
			where ${matches} and ${onPlan} and ${belongs} and ${via} and ${from}
		) customers
		order by ${order}
		limit ${query.size} offset ${(query.page - 1) * query.size}`;
	return {
		customers: rows.map(({ total: _, networks, ...row }) => ({
			...row,
			networks: networks?.split(',') ?? []
		})),
		total: rows[0]?.total ?? 0
	};
}

export async function loadCustomer(id: string, postsPage: number) {
	const sql = await business();
	const zone = env.TIME_ZONE;
	const days = daysOf(CHART_DAYS);
	const from = sql`(${days[0]!}::date)::timestamp at time zone ${zone}`;
	const at = sql`coalesce(case when r.status = 'published' then r.published_at end, p.actual_run_at, r.updated_at)`;
	const [users, organizations, workspaces, channels, posts, sessions, results] = await Promise.all([
		sql<
			(SignUp & {
				id: string;
				email: string;
				display_name: string;
				avatar_url: string;
				email_verified_at: Date | null;
				created_at: Date;
				disabled_at: Date | null;
				deletion_requested_at: Date | null;
				deletion_refusal: string;
				is_admin: boolean;
				last_active_at: Date | null;
				second_step: boolean;
				providers: string[];
				campaign: string;
				landing_page: string;
				country: string;
				published: number;
				failed: number;
			})[]
		>`
			select u.id, u.email::text, u.display_name, u.avatar_url, u.email_verified_at, u.created_at, u.disabled_at,
				u.deletion_requested_at, u.deletion_refusal, u.is_admin, ${lastActive(sql)} as last_active_at,
				(u.totp_enabled_at is not null or u.passkey_enabled_at is not null) as second_step,
				array(select distinct i.provider_id from user_identities i where i.user_id = u.id order by 1) as providers,
				coalesce(s.surface, 'web') as surface, coalesce(s.method, 'email') as method, ${sourceIn(sql)} as source,
				coalesce(s.medium, '') as medium, coalesce(s.campaign, '') as campaign,
				coalesce(s.landing_page, '') as landing_page, coalesce(s.country, '') as country,
				(select count(*) from renditions r join publications p on p.id = r.publication_id
				  where p.created_by = u.id and r.status = 'published')::int as published,
				(select count(*) from renditions r join publications p on p.id = r.publication_id
				  where p.created_by = u.id and r.status = 'failed')::int as failed
			from users u left join user_sign_ups s on s.user_id = u.id where u.id = ${id}`,
		sql<
			(PlanRow & {
				id: string;
				name: string;
				role: string;
				paddle_customer_id: string | null;
				used_channels: number;
				members: number;
			})[]
		>`
			select o.id, o.name, m.role, p.paddle_customer_id, ${planColumns(sql)},
				(select count(*) from social_accounts a join workspaces w on w.id = a.workspace_id
				  where w.organization_id = o.id and a.is_active)::int as used_channels,
				(select count(*) from organization_members x where x.organization_id = o.id)::int as members
			from organization_members m join organizations o on o.id = m.organization_id
			left join organization_plans p on p.organization_id = o.id
			where m.user_id = ${id}
			order by m.role = 'owner' desc, o.created_at`,
		sql<
			{
				id: string;
				organization_id: string;
				name: string;
				role: string;
				members: number;
				channels: number;
				created_at: Date;
			}[]
		>`
			select w.id, w.organization_id, w.name, m.role, w.created_at,
				(select count(*) from workspace_members x where x.workspace_id = w.id and x.status = 'active')::int as members,
				(select count(*) from social_accounts a where a.workspace_id = w.id and a.is_active)::int as channels
			from workspace_members m join workspaces w on w.id = m.workspace_id
			where m.user_id = ${id} and m.status = 'active' order by w.created_at`,
		sql<
			{
				id: string;
				platform: string;
				account_username: string;
				is_active: boolean;
				problem: string;
				workspace: string;
				created_at: Date;
			}[]
		>`
			select a.id, a.platform, a.account_username, a.is_active, w.name as workspace, a.created_at,
				coalesce(nullif(a.preflight_failure, ''), nullif(a.error_message, ''), '') as problem
			from social_accounts a join workspaces w on w.id = a.workspace_id
			join workspace_members m on m.workspace_id = w.id and m.user_id = ${id} and m.status = 'active'
			order by a.is_active desc, a.platform, a.created_at limit 500`,
		sql<
			{
				id: string;
				platform: string;
				status: string;
				error_message: string | null;
				external_url: string | null;
				workspace: string;
				at: Date;
				total: number;
			}[]
		>`
			select r.id, r.platform, r.status, r.error_message, r.external_url, w.name as workspace,
				coalesce(case when r.status = 'published' then r.published_at end, p.actual_run_at, p.scheduled_at, r.updated_at) as at, (count(*) over ())::int as total
			from renditions r join publications p on p.id = r.publication_id join workspaces w on w.id = p.workspace_id
			where p.created_by = ${id} and r.status <> 'draft'
			order by at desc limit ${POSTS} offset ${(postsPage - 1) * POSTS}`,
		sql<
			{
				id: string;
				user_agent: string;
				ip_address: string;
				last_used_at: Date | null;
				created_at: Date;
			}[]
		>`
			select id, user_agent, ip_address, last_used_at, created_at from user_sessions
			where user_id = ${id} and revoked_at is null and expires_at > now()
			order by coalesce(last_used_at, created_at) desc limit 200`,
		sql<{ day: string; status: string; n: number }[]>`
			select to_char(${at} at time zone ${zone}, 'YYYY-MM-DD') as day, r.status, count(*)::int as n
			from renditions r join publications p on p.id = r.publication_id
			where p.created_by = ${id} and r.status in ('published', 'failed') and ${at} >= ${from}
			group by 1, 2`
	]);
	const byDay = (status: string) =>
		fillDays(
			days,
			results.filter((row) => row.status === status)
		);
	const user = users[0];
	if (!user) return null;
	return {
		user,
		days,
		delivered: byDay('published'),
		failed: byDay('failed'),
		organizations: organizations.map((row) => ({
			...row,
			in_effect: planInEffect(row),
			trial_of: trialOf(row),
			trial_over: trialOver(row),
			limit: channelLimit(row),
			store: boughtIn(row)
		})),
		workspaces: [...workspaces],
		channels: [...channels],
		posts: posts.map(({ total: _, ...row }) => row),
		postsTotal: posts[0]?.total ?? 0,
		sessions: [...sessions]
	};
}

export interface PlanChange {
	plan: PackageId | 'free';
	/** Counts when it is more than the package has. */
	channels: number;
	cycle: 'monthly' | 'yearly';
}

/**
 * Gives an organization a plan. Refuses while a customer pays for one, because the store's next
 * message would overwrite the change and the customer would keep paying for the old plan.
 */
export async function givePlan(
	organizationId: string,
	change: PlanChange
): Promise<{ name: string; plan: PlanId } | null> {
	const sql = await business();
	const own = change.plan === 'free' ? Infinity : PACKAGES[change.plan].channels;
	const granted = change.channels > own ? change.channels : 0;
	return sql.begin(async (tx) => {
		const [organization] = await tx<(PlanRow & { name: string })[]>`
			select o.name, ${planColumns(sql)}
			from organizations o left join organization_plans p on p.organization_id = o.id
			where o.id = ${organizationId}`;
		if (!organization || boughtIn(organization)) return null;
		const [changed] = await tx<{ organization_id: string }[]>`
			insert into organization_plans (organization_id, plan, channels, billing_cycle, updated_at)
			values (${organizationId}, ${change.plan}, ${granted}, ${change.cycle}, now())
			on conflict (organization_id) do update set
				plan = excluded.plan, channels = excluded.channels, billing_cycle = excluded.billing_cycle,
				updated_at = excluded.updated_at
			where not (organization_plans.subscription_store <> ''
				and organization_plans.subscription_status in ('active', 'trialing', 'past_due'))
			returning organization_id`;
		if (!changed) return null;
		const { name, free_ended } = organization;
		return { name, plan: change.plan === 'free' && free_ended ? 'none' : change.plan };
	});
}

/** Runs the Team trial until the end of the given number of days from now. */
export async function extendTrial(
	organizationId: string,
	days: number
): Promise<{ name: string } | { refusal: 'plan' } | null> {
	const sql = await business();
	const [organization] = await sql<{ name: string }[]>`
		select name from organizations where id = ${organizationId}`;
	if (!organization) return null;
	const [changed] = await sql<{ organization_id: string }[]>`
		insert into organization_plans (organization_id, plan, channels, billing_cycle, trial_started_at, trial_ends_at, updated_at)
		values (${organizationId}, 'free', 0, 'monthly', now(), now() + ${days}::int * interval '1 day', now())
		on conflict (organization_id) do update set
			trial_started_at = coalesce(organization_plans.trial_started_at, excluded.trial_started_at),
			trial_ends_at = excluded.trial_ends_at, updated_at = excluded.updated_at
		where organization_plans.plan = 'free'
			and not (organization_plans.subscription_store <> ''
				and organization_plans.subscription_status in ('active', 'trialing', 'past_due'))
		returning organization_id`;
	return changed ? organization : { refusal: 'plan' };
}

export async function signOutCustomer(
	userId: string
): Promise<{ email: string; count: number } | null> {
	const sql = await business();
	const [user] = await sql<{ email: string }[]>`select email::text from users where id = ${userId}`;
	if (!user) return null;
	const ended = await sql`
		update user_sessions set revoked_at = now() where user_id = ${userId} and revoked_at is null`;
	return { email: user.email, count: ended.count };
}

/**
 * Locks a customer out of the app, or lets them in again. The app refuses every sign-in, API key
 * and scheduled post of a disabled account; nothing is deleted.
 */
export async function setDisabled(
	userId: string,
	disabled: boolean
): Promise<{ email: string } | null> {
	const sql = await business();
	return sql.begin(async (tx) => {
		const [user] = await tx<{ email: string }[]>`
			update users set disabled_at = ${disabled ? tx`now()` : null}, deletion_requested_at = null, deletion_refusal = ''
			where id = ${userId} returning email::text`;
		if (!user) return null;
		if (disabled) {
			await tx`update user_sessions set revoked_at = now() where user_id = ${userId} and revoked_at is null`;
		}
		return user;
	});
}

/** Why the app would not delete an account. */
export type DeletionRefusal = 'gone' | 'other-email' | 'administrator' | 'active_billing';

/**
 * Asks the app to delete an account and everything only it owns. The app does it within a minute,
 * the same way as when customers delete their own account; until then the account is locked.
 */
export async function requestDeletion(
	userId: string,
	typedEmail: string
): Promise<{ email: string } | { refusal: DeletionRefusal }> {
	const sql = await business();
	return sql.begin(async (tx) => {
		const [user] = await tx<{ email: string; is_admin: boolean }[]>`
			select email::text, is_admin from users where id = ${userId}`;
		if (!user) return { refusal: 'gone' };
		if (typedEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
			return { refusal: 'other-email' };
		}
		if (user.is_admin) return { refusal: 'administrator' };
		const plans = await tx<PlanRow[]>`
			select ${planColumns(sql)}
			from organization_members m join organizations o on o.id = m.organization_id
			join organization_plans p on p.organization_id = o.id
			where m.user_id = ${userId} and m.role = 'owner'`;
		// A phone's store cancels only for the person who bought there, and must not keep them here.
		if (plans.some((plan) => boughtIn(plan) === 'paddle')) return { refusal: 'active_billing' };
		await tx`
			update users set deletion_requested_at = now(), deletion_refusal = '',
				disabled_at = coalesce(disabled_at, now())
			where id = ${userId}`;
		await tx`update user_sessions set revoked_at = now() where user_id = ${userId} and revoked_at is null`;
		return { email: user.email };
	});
}

/** Takes a deletion back while the app has not carried it out. The account stays disabled. */
export async function keepAccount(userId: string): Promise<{ email: string } | null> {
	const sql = await business();
	const [user] = await sql<{ email: string }[]>`
		update users set deletion_requested_at = null where id = ${userId} returning email::text`;
	return user ?? null;
}
