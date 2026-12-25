<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import Ban from '@lucide/svelte/icons/ban';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Smartphone from '@lucide/svelte/icons/monitor-smartphone';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Chart from '#lib/charts/chart.svelte';
	import Days from '#lib/charts/days.svelte';
	import { ago, dayLabel, device, money, number, percent, short, useClock } from '#lib/format.ts';
	import { networkName } from '#lib/networks.ts';
	import {
		PACKAGES,
		packageOf,
		packagePrice,
		PLAN_NAMES,
		STORE_NAMES,
		TRIAL_DAYS,
		type PackageId
	} from '#lib/plans.ts';
	import { countryName, METHOD_NAMES, sourceName, SURFACE_NAMES } from '#lib/sign-ups.ts';
	import Avatar from '#lib/ui/avatar.svelte';
	import Badge from '#lib/ui/badge.svelte';
	import Button from '#lib/ui/button.svelte';
	import Channel from '#lib/ui/channel.svelte';
	import Dialog from '#lib/ui/dialog.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Field from '#lib/ui/field.svelte';
	import Head from '#lib/ui/head.svelte';
	import Paged from '#lib/ui/paged.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import PlanBadge from '#lib/ui/plan-badge.svelte';
	import ResultBadge from '#lib/ui/result-badge.svelte';
	import Select from '#lib/ui/select.svelte';
	import Stats from '#lib/ui/stats.svelte';
	import Table from '#lib/ui/table.svelte';
	import Toast from '#lib/ui/toast.svelte';

	let { data, form } = $props();
	const clock = useClock();
	const user = $derived(data.user);
	const name = $derived(user.display_name || user.email);

	type Organization = (typeof data.organizations)[number];
	let dialog = $state<'plan' | 'trial' | 'sign-out' | 'access' | 'delete' | null>(null);
	let chosen = $state<Organization | null>(null);
	let plan = $state('free');
	let channels = $state<number | string>(0);
	let cycle = $state('monthly');
	let trialDays = $state<number | string>(TRIAL_DAYS);
	let typedEmail = $state<string | number>('');
	let busy = $state(false);

	function openPlan(organization: Organization) {
		chosen = organization;
		pickPlan(organization.plan ?? 'free');
		channels = Math.max(organization.channels ?? 0, own);
		cycle = organization.billing_cycle ?? 'monthly';
		dialog = 'plan';
	}
	/** The channels of the package in the dialog. */
	const own = $derived(packageOf(plan) ? PACKAGES[plan as PackageId].channels : 0);
	function pickPlan(next: string) {
		plan = next;
		channels = own;
	}
	function openTrial(organization: Organization) {
		chosen = organization;
		trialDays = TRIAL_DAYS;
		dialog = 'trial';
	}
	function openDelete() {
		typedEmail = '';
		dialog = 'delete';
	}
	const send = () => {
		busy = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = false;
			dialog = null;
		};
	};

	const sent = $derived(user.published + user.failed);
	const live = $derived(data.channels.filter((channel) => channel.is_active));
	const again = $derived(live.filter((channel) => channel.problem).length);
	const networks = $derived(new Set(live.map((channel) => channel.platform)).size);
	const stats = $derived([
		{
			label: 'Posts delivered',
			value: short(user.published),
			note: sent
				? user.failed
					? `${percent(user.published, sent)}, ${number(user.failed)} failed`
					: 'None failed'
				: 'Nothing sent yet'
		},
		{
			label: 'Channels',
			value: number(live.length),
			note: again
				? `${number(again)} must be reconnected`
				: live.length
					? `on ${number(networks)} ${networks === 1 ? 'network' : 'networks'}`
					: 'None connected yet'
		},
		{
			label: 'Workspaces',
			value: number(data.workspaces.length),
			note: data.workspaces[0]?.name ?? ''
		},
		{
			label: 'Last active',
			value: user.last_active_at ? ago(user.last_active_at) : 'Never',
			note: `Joined ${clock.day(user.created_at)}`
		}
	]);
	const days = $derived(data.days.map(dayLabel));
	const posts = $derived([
		{ name: 'Delivered', color: 'var(--chart-1)', values: data.delivered },
		{ name: 'Failed', color: 'var(--chart-bad)', values: data.failed }
	]);
	const recent = $derived([...data.delivered, ...data.failed].reduce((all, n) => all + n, 0));
	const signIns = $derived(
		user.providers
			.map((provider) =>
				provider === 'google' || provider === 'apple' ? METHOD_NAMES[provider] : METHOD_NAMES.sso
			)
			.join(', ') || 'Email and password'
	);
	const facts = $derived([
		{ label: 'Email', value: user.email_verified_at ? 'Confirmed' : 'Not confirmed' },
		{ label: 'Signs in with', value: signIns },
		{ label: 'Second step', value: user.second_step ? 'On' : 'Off' }
	]);
	/** What brought them. A part nobody recorded is left out, so the list says only what is known. */
	const origin = $derived(
		[
			{ label: 'On', value: `${SURFACE_NAMES[user.surface]}, ${clock.day(user.created_at)}` },
			{ label: 'With', value: METHOD_NAMES[user.method] },
			{ label: 'Came from', value: sourceName(user.source, user.medium) },
			{ label: 'Campaign', value: user.campaign },
			{ label: 'First page', value: user.landing_page },
			{ label: 'Country', value: user.country && countryName(user.country) }
		].filter((fact) => fact.value)
	);
	const plural = (count: number, one: string) => `${number(count)} ${one}${count === 1 ? '' : 's'}`;
	/** Organizations nobody else belongs to go with the account; the others stay with their people. */
	const alone = $derived(data.organizations.filter((organization) => organization.members === 1));
	const shared = $derived(data.organizations.filter((organization) => organization.members > 1));
	const goes = $derived(
		data.workspaces.filter((workspace) =>
			alone.some((organization) => organization.id === workspace.organization_id)
		)
	);
	const collects = $derived(
		data.organizations.find(
			(organization) => organization.role === 'owner' && organization.store === 'paddle'
		)
	);
	const deletion = $derived.by(() => {
		if (collects) {
			return `The subscription of ${collects.name} still renews. Cancel it in Paddle first, then the account can be deleted.`;
		}
		const channelsGone = goes.reduce((all, workspace) => all + workspace.channels, 0);
		const what = goes.length
			? ` with ${plural(goes.length, 'workspace')}, ${plural(channelsGone, 'channel')} and every post and file in them`
			: '';
		const stays = shared.length
			? ` ${shared.map((organization) => organization.name).join(', ')} stays with the other members.`
			: '';
		return `The account is deleted for good${what}.${stays} This cannot be undone.`;
	});
	const REFUSALS: Record<string, string> = {
		active_billing: 'A subscription still renews. Cancel it in Paddle, then delete the account.',
		last_administrator: 'It is the only administrator of the app.'
	};

	// The app deletes a requested account within a minute; this page follows it.
	$effect(() => {
		if (!user.deletion_requested_at) return;
		const timer = setInterval(() => void invalidateAll(), 10_000);
		return () => clearInterval(timer);
	});

	/** What the customer pays, or why nothing. */
	function price(organization: Organization): string {
		const trial = organization.in_effect === 'trial';
		const over = trial ? clock.day(organization.trial_over!) : '';
		const bought = packageOf(organization.plan);
		if (organization.store && bought) {
			if (trial && organization.ends_at) return `Canceled, ends ${over}`;
			const amount = money(packagePrice(bought, organization.billing_cycle));
			const each = organization.billing_cycle === 'yearly' ? 'a year' : 'a month';
			const late = organization.subscription_status === 'past_due' ? ', payment overdue' : '';
			const place =
				organization.store === 'paddle'
					? 'on the website'
					: `in ${organization.store === 'app_store' ? 'the ' : ''}${STORE_NAMES[organization.store]}`;
			return `Pays ${amount} ${each} ${place}${trial ? ` from ${over}` : late}`;
		}
		if (trial) return `Ends ${over}, no card given`;
		if (organization.in_effect === 'none') {
			return organization.trial_started_at ? 'The plan ended' : 'Has not chosen one yet';
		}
		return organization.in_effect === 'free' ? 'Pays nothing' : 'Given by you, not paid';
	}
</script>

<Head title={name}>
	{#snippet lead()}
		<Button
			look="quiet"
			size="icon"
			href="/customers"
			class="-ms-2.5 -me-2"
			aria-label="Back to customers"
		>
			<ChevronLeft class="size-5" />
		</Button>
		<Avatar {name} src={user.avatar_url} size={52} />
	{/snippet}
	{#snippet below()}
		<span class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
			{#if user.display_name}<span class="truncate">{user.email}</span>{/if}
			{#if data.organizations[0]}
				<PlanBadge
					plan={data.organizations[0].in_effect}
					trialOf={data.organizations[0].trial_of}
				/>
			{/if}
			{#if user.deletion_requested_at}
				<Badge tone="bad">Being deleted</Badge>
			{:else if user.disabled_at}
				<Badge tone="bad">Disabled</Badge>
			{/if}
			{#if !user.email_verified_at}<Badge tone="warn">Email not confirmed</Badge>{/if}
		</span>
	{/snippet}
	{#if data.sessions.length}
		<Button onclick={() => (dialog = 'sign-out')}>Sign out everywhere</Button>
	{/if}
	{#if !user.disabled_at}
		<Button onclick={() => (dialog = 'access')}><Ban class="size-4" />Disable account</Button>
	{/if}
	{#if !user.deletion_requested_at && !user.is_admin}
		<Button look="danger" onclick={openDelete}><Trash class="size-4" />Delete account</Button>
	{/if}
</Head>

<Toast text={form?.done ?? form?.error ?? ''} bad={Boolean(form?.error)} of={form} />

{#if user.deletion_requested_at}
	<div
		class="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-bad-wash px-5 py-4 text-bad"
	>
		<Trash class="size-5 shrink-0" />
		<p class="min-w-0 flex-1 basis-60" role="status">
			<span class="font-medium">
				Being deleted since {clock.moment(user.deletion_requested_at)}.
			</span>
			The app removes the account within a minute. If it is still here after ten, look at System.
		</p>
		<form method="POST" action="?/keep" {@attach enhance(send)}>
			<Button type="submit" {busy}>Keep account</Button>
		</form>
	</div>
{:else if user.disabled_at}
	<div
		class="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-bad-wash px-5 py-4 text-bad"
	>
		<Ban class="size-5 shrink-0" />
		<p class="min-w-0 flex-1 basis-60">
			<span class="font-medium">Disabled since {clock.moment(user.disabled_at)}.</span>
			This customer cannot sign in and no post goes out.
			{#if user.deletion_refusal}
				The app did not delete the account:
				{REFUSALS[user.deletion_refusal] ?? 'an organization it belongs to has no owner.'}
			{:else}
				Nothing is deleted.
			{/if}
		</p>
		<form method="POST" action="?/enable" {@attach enhance(send)}>
			<Button type="submit" {busy}>Enable account</Button>
		</form>
	</div>
{/if}

<Stats {stats} />

<div class="mt-5 grid gap-5 lg:grid-cols-3">
	<Chart
		class="lg:col-span-2"
		title="Posts by day"
		figure={number(recent)}
		note="sent in {data.days.length} days"
		{days}
		series={posts}
	>
		<Days label="Posts by day" {days} series={posts} />
	</Chart>

	<Panel title={data.organizations.length > 1 ? 'Plans' : 'Plan'} flush>
		<ul class="flex flex-1 flex-col">
			{#each data.organizations as organization (organization.id)}
				{const own = $derived(
					data.workspaces.filter((row) => row.organization_id === organization.id)
				)}
				{const full = $derived(organization.used_channels > organization.limit)}
				<li class="flex flex-1 flex-col border-t border-line px-5 py-4 first:border-t-0 first:pt-0">
					<p class="flex items-center gap-2.5">
						<span class="min-w-0 flex-1 truncate font-medium">{organization.name}</span>
						<PlanBadge plan={organization.in_effect} trialOf={organization.trial_of} />
					</p>
					<p class="mt-0.5 text-[0.8rem] text-ink-3">{price(organization)}</p>

					<p class="mt-4 flex items-baseline justify-between gap-3">
						<span class="text-ink-2">Channels</span>
						<span class="tabular-nums">
							<span class="font-medium">{number(organization.used_channels)}</span>
							<span class="text-ink-3">of {number(organization.limit)}</span>
						</span>
					</p>
					<span class="mt-1.5 block h-2 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
						<span
							class="block h-full rounded-full {full
								? 'bg-[var(--chart-3)]'
								: 'bg-[var(--chart-1)]'}"
							style="width: {Math.min(
								100,
								(organization.used_channels / organization.limit) * 100
							)}%"
						></span>
					</span>
					{#if full}
						<p class="mt-1.5 text-[0.8rem] text-warn">
							{number(organization.used_channels - organization.limit)} locked until the plan covers
							them
						</p>
					{/if}

					<ul class="mt-4 space-y-1.5 text-[0.8rem]">
						{#each own as workspace (workspace.id)}
							<li class="flex justify-between gap-3">
								<span class="truncate text-ink-2">{workspace.name}</span>
								<span class="shrink-0 text-ink-3">
									{number(workspace.channels)}
									{workspace.channels === 1 ? 'channel' : 'channels'},
									{number(workspace.members)}
									{workspace.members === 1 ? 'person' : 'people'}
								</span>
							</li>
						{/each}
					</ul>

					{#if organization.role !== 'owner'}
						<p class="mt-4 text-[0.8rem] text-ink-3">Someone else owns this one.</p>
					{:else if !organization.store}
						<div class="mt-auto flex gap-2 pt-5">
							<Button class="flex-1" onclick={() => openPlan(organization)}>Change plan</Button>
							{#if !packageOf(organization.plan)}
								<Button class="flex-1" onclick={() => openTrial(organization)}>
									{organization.in_effect === 'trial' ? 'Extend trial' : 'Give a trial'}
								</Button>
							{/if}
						</div>
					{/if}
				</li>
			{:else}
				<Empty title="No organization" note="This customer has not finished setting up." />
			{/each}
		</ul>
	</Panel>

	<Panel title="Channels" flush class="lg:col-span-2">
		{#if data.channels.length}
			<Paged rows={data.channels} size={12}>
				{#snippet children(rows)}
					<ul class="grid gap-x-6 px-5 pb-4 {rows.length > 1 ? 'sm:grid-cols-2' : ''}">
						{#each rows as channel (channel.id)}
							<li class="flex items-center gap-3 py-2">
								<Channel
									network={channel.platform}
									title={channel.account_username || 'No name'}
									note="{networkName(channel.platform)}{data.workspaces.length > 1
										? `, ${channel.workspace}`
										: ''}"
									off={!channel.is_active}
								/>
								{#if !channel.is_active}
									<Badge>Disconnected</Badge>
								{:else if channel.problem}
									<Badge tone="warn">Reconnect</Badge>
								{/if}
							</li>
						{/each}
					</ul>
				{/snippet}
			</Paged>
		{:else}
			<Empty title="No channel yet" />
		{/if}
	</Panel>

	<Panel title="Account">
		<dl class="space-y-3">
			{#each facts as fact (fact.label)}
				<div class="flex justify-between gap-4">
					<dt class="text-ink-3">{fact.label}</dt>
					<dd class="text-end font-medium">{fact.value}</dd>
				</div>
			{/each}
		</dl>
		<h3 class="mt-5 border-t border-line pt-4 text-[0.85rem]">Signed up</h3>
		<dl class="mt-3 space-y-3">
			{#each origin as fact (fact.label)}
				<div class="flex justify-between gap-4">
					<dt class="shrink-0 text-ink-3">{fact.label}</dt>
					<dd class="min-w-0 text-end font-medium wrap-anywhere">{fact.value}</dd>
				</div>
			{/each}
		</dl>
		<h3 class="mt-5 border-t border-line pt-4 text-[0.85rem]">Signed in on</h3>
		{#if data.sessions.length}
			<div class="-mx-5 mt-1 -mb-5 flex flex-1 flex-col">
				<Paged rows={data.sessions} size={3}>
					{#snippet children(rows)}
						<ul class="pb-3">
							{#each rows as session (session.id)}
								<li class="flex items-center gap-3 px-5 py-2">
									<Smartphone class="size-4.5 shrink-0 text-ink-3" />
									<span class="min-w-0 flex-1">
										<span class="block truncate">{device(session.user_agent)}</span>
										<span class="block truncate text-[0.8rem] text-ink-3">
											{session.ip_address || 'Unknown address'}
										</span>
									</span>
									<span class="shrink-0 text-[0.8rem] text-ink-3">
										{ago(session.last_used_at ?? session.created_at)}
									</span>
								</li>
							{/each}
						</ul>
					{/snippet}
				</Paged>
			</div>
		{:else}
			<p class="mt-2 text-ink-3">Not signed in anywhere</p>
		{/if}
	</Panel>

	<Panel title="Latest posts" flush class="lg:col-span-3">
		{#if data.posts.length}
			<Table
				label="Latest posts"
				columns={[
					{ label: 'Network' },
					{ label: 'Result' },
					{ label: 'When', class: 'max-sm:hidden' },
					{ label: 'Open', silent: true, class: 'max-sm:hidden' }
				]}
			>
				{#each data.posts as post (post.id)}
					<tr>
						<td class="sm:min-w-44">
							<Channel
								network={post.platform}
								title={networkName(post.platform)}
								note={post.workspace}
							/>
						</td>
						<td class="sm:w-1/2">
							<ResultBadge status={post.status} />
							<span class="mt-1 block text-[0.8rem] text-ink-3 sm:hidden">
								{clock.moment(post.at)}
							</span>
							{#if post.status !== 'published' && post.error_message}
								<p class="mt-1.5 max-w-md text-[0.8rem] text-ink-2">{post.error_message}</p>
							{/if}
						</td>
						<td class="whitespace-nowrap text-ink-2 max-sm:hidden">{clock.moment(post.at)}</td>
						<td class="text-end max-sm:hidden">
							{#if post.external_url?.startsWith('https://')}
								<a
									href={post.external_url}
									target="_blank"
									rel="noreferrer"
									class="-my-1 inline-flex rounded-md p-1.5 text-ink-3 hover:bg-sunken hover:text-ink"
									aria-label="Open the post at the network"
								>
									<ExternalLink class="size-4" />
								</a>
							{/if}
						</td>
					</tr>
				{/each}
			</Table>
			<Pages
				small
				name="posts"
				total={data.postsTotal}
				size={data.postsSize}
				current={data.postsPage}
			/>
		{:else}
			<Empty title="No post yet" />
		{/if}
	</Panel>
</div>

<Dialog
	title="Change the plan"
	note="{chosen?.name} gets the plan at once. Nothing is charged."
	bind:open={() => dialog === 'plan', (open) => (dialog = open ? 'plan' : null)}
>
	<form method="POST" action="?/plan" {@attach enhance(send)} class="space-y-4">
		<input type="hidden" name="organization" value={chosen?.id} />
		<Select
			label="Plan"
			name="plan"
			value={plan}
			onpick={pickPlan}
			options={[
				{ value: 'free', label: chosen?.free_ended ? PLAN_NAMES.none : PLAN_NAMES.free },
				...Object.keys(PACKAGES).map((id) => ({ value: id, label: PLAN_NAMES[id as PackageId] }))
			]}
		/>
		{#if own}
			<Field
				label="Channels"
				hint="{PLAN_NAMES[plan as PackageId]} has {number(own)}. Enter more to grant them."
				name="channels"
				type="number"
				min={own}
				max="1000"
				required
				bind:value={channels}
			/>
			<input type="hidden" name="cycle" value={cycle} />
		{/if}
		<div class="flex justify-end gap-2 pt-2">
			<Button onclick={() => (dialog = null)}>Cancel</Button>
			<Button look="primary" type="submit" {busy}>Change plan</Button>
		</div>
	</form>
</Dialog>

<Dialog
	title={chosen?.in_effect === 'trial' ? 'Extend the trial' : 'Give a trial'}
	note="{chosen?.name} can use everything in Team until the trial ends."
	bind:open={() => dialog === 'trial', (open) => (dialog = open ? 'trial' : null)}
>
	<form method="POST" action="?/trial" {@attach enhance(send)} class="space-y-4">
		<input type="hidden" name="organization" value={chosen?.id} />
		<Field
			label="Days from today"
			name="days"
			type="number"
			min="1"
			max="365"
			required
			bind:value={trialDays}
		/>
		<div class="flex justify-end gap-2 pt-2">
			<Button onclick={() => (dialog = null)}>Cancel</Button>
			<Button look="primary" type="submit" {busy}>
				{chosen?.in_effect === 'trial' ? 'Extend trial' : 'Give trial'}
			</Button>
		</div>
	</form>
</Dialog>

<Dialog
	title="Sign out everywhere"
	note="{name} has to sign in again on every device. Scheduled posts still go out."
	bind:open={() => dialog === 'sign-out', (open) => (dialog = open ? 'sign-out' : null)}
>
	<form method="POST" action="?/signOut" {@attach enhance(send)} class="flex justify-end gap-2">
		<Button onclick={() => (dialog = null)}>Cancel</Button>
		<Button look="danger" type="submit" {busy}>Sign out everywhere</Button>
	</form>
</Dialog>

<Dialog
	title="Disable this account"
	note="{name} is signed out everywhere and cannot sign in, use the API or post. Scheduled posts do not go out. Nothing is deleted, and you can enable the account again."
	bind:open={() => dialog === 'access', (open) => (dialog = open ? 'access' : null)}
>
	<form method="POST" action="?/disable" {@attach enhance(send)} class="flex justify-end gap-2">
		<Button onclick={() => (dialog = null)}>Cancel</Button>
		<Button look="danger" type="submit" {busy}>Disable account</Button>
	</form>
</Dialog>

<Dialog
	title="Delete this account"
	note={deletion}
	bind:open={() => dialog === 'delete', (open) => (dialog = open ? 'delete' : null)}
>
	{#if collects}
		<div class="flex justify-end">
			<Button onclick={() => (dialog = null)}>Close</Button>
		</div>
	{:else}
		<form method="POST" action="?/delete" {@attach enhance(send)} class="space-y-4">
			<Field
				label="Type {user.email} to confirm"
				name="email"
				type="email"
				autocomplete="off"
				required
				bind:value={typedEmail}
			/>
			<div class="flex justify-end gap-2 pt-2">
				<Button onclick={() => (dialog = null)}>Cancel</Button>
				<Button
					look="danger"
					type="submit"
					disabled={String(typedEmail).trim().toLowerCase() !== user.email.toLowerCase()}
					{busy}
				>
					Delete account
				</Button>
			</div>
		</form>
	{/if}
</Dialog>
