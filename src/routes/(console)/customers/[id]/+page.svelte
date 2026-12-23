<script lang="ts">
	import { enhance } from '$app/forms';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { ago, device, money, number, useClock } from '#lib/format.ts';
	import { monthlyRevenue } from '#lib/plans.ts';
	import Avatar from '#lib/ui/avatar.svelte';
	import Badge from '#lib/ui/badge.svelte';
	import Button from '#lib/ui/button.svelte';
	import Channel from '#lib/ui/channel.svelte';
	import Dialog from '#lib/ui/dialog.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Field from '#lib/ui/field.svelte';
	import Head from '#lib/ui/head.svelte';
	import Network from '#lib/ui/network.svelte';
	import Paged from '#lib/ui/paged.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import PlanBadge from '#lib/ui/plan-badge.svelte';
	import ResultBadge from '#lib/ui/result-badge.svelte';
	import Select from '#lib/ui/select.svelte';
	import Table from '#lib/ui/table.svelte';
	import Toast from '#lib/ui/toast.svelte';

	let { data, form } = $props();
	const clock = useClock();
	const user = $derived(data.user);
	const name = $derived(user.display_name || user.email);

	type Organization = (typeof data.organizations)[number];
	let dialog = $state<'plan' | 'trial' | 'sign-out' | null>(null);
	let chosen = $state<Organization | null>(null);
	let plan = $state('free');
	let channels = $state<number | string>(1);
	let cycle = $state('monthly');
	let days = $state<number | string>(14);
	let busy = $state(false);

	function openPlan(organization: Organization) {
		chosen = organization;
		plan = organization.plan ?? 'free';
		channels = Math.max(organization.channels ?? 0, organization.used_channels, 1);
		cycle = organization.billing_cycle ?? 'monthly';
		dialog = 'plan';
	}
	function openTrial(organization: Organization) {
		chosen = organization;
		days = 14;
		dialog = 'trial';
	}
	const send = () => {
		busy = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = false;
			dialog = null;
		};
	};
	const facts = $derived([
		{ label: 'Joined', value: clock.day(user.created_at) },
		{ label: 'Email', value: user.email_verified_at ? 'Confirmed' : 'Not confirmed' },
		{ label: 'Signs in with', value: user.google ? 'Google' : 'Email and password' },
		{ label: 'Second step', value: user.second_step ? 'On' : 'Off' },
		{ label: 'Posts delivered', value: number(user.published) },
		{ label: 'Posts failed', value: number(user.failed) }
	]);
</script>

<Head title={name} note={user.display_name ? user.email : undefined}>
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
		<Avatar {name} src={user.avatar_url} size={48} />
	{/snippet}
	<Button onclick={() => (dialog = 'sign-out')}>Sign out everywhere</Button>
</Head>

<Toast text={form?.done ?? form?.error ?? ''} bad={Boolean(form?.error)} of={form} />

<dl
	class="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3 xl:grid-cols-6"
>
	{#each facts as fact (fact.label)}
		<div class="bg-panel px-5 py-4">
			<dt class="text-[0.8rem] text-ink-3">{fact.label}</dt>
			<dd class="mt-0.5 font-medium">{fact.value}</dd>
		</div>
	{/each}
</dl>

<div class="mt-5 grid gap-5 lg:grid-cols-3">
	<div class="min-w-0 space-y-5 lg:col-span-2">
		<Panel title="Organizations and plans" flush>
			<ul class="pb-1">
				{#each data.organizations as organization (organization.id)}
					<li class="border-t border-line px-5 py-4 first:border-t-0 first:pt-1">
						<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
							<div class="min-w-0 flex-1 basis-56">
								<p class="flex items-center gap-2.5">
									<span class="truncate font-medium">{organization.name}</span>
									<PlanBadge plan={organization.in_effect} />
								</p>
								<p class="mt-1 text-[0.8rem] text-ink-3">
									{#if organization.in_effect === 'trial'}
										Ends {clock.day(organization.trial_ends_at!)}.
									{:else if organization.through_paddle}
										{money(
											monthlyRevenue(
												organization.plan ?? '',
												organization.channels ?? 0,
												organization.billing_cycle ?? ''
											)
										)}
										a month through Paddle{organization.subscription_status === 'past_due'
											? ', payment overdue'
											: ''}.
									{:else if organization.in_effect !== 'free'}
										Given from this console, not paid.
									{/if}
									{number(organization.used_channels)}
									{organization.used_channels === 1 ? 'channel' : 'channels'}
									connected{organization.in_effect === 'essentials' ||
									organization.in_effect === 'team'
										? ` of ${number(organization.channels ?? 0)}`
										: ''}, {number(organization.members)}
									{organization.members === 1 ? 'person' : 'people'}, role: {organization.role}
								</p>
							</div>
							{#if !organization.through_paddle}
								<div class="flex gap-2">
									{#if organization.in_effect === 'free' || organization.in_effect === 'trial'}
										<Button onclick={() => openTrial(organization)}>
											{organization.in_effect === 'trial' ? 'Extend trial' : 'Give a trial'}
										</Button>
									{/if}
									<Button onclick={() => openPlan(organization)}>Change plan</Button>
								</div>
							{/if}
						</div>
						{#if data.workspaces.some((row) => row.organization_id === organization.id)}
							<ul class="mt-3 flex flex-wrap gap-2">
								{#each
									data.workspaces.filter(
										(row) => row.organization_id === organization.id
									) as workspace (workspace.id)
								}
									<li class="rounded-lg bg-sunken px-3 py-1.5 text-[0.8rem]">
										<span class="font-medium">{workspace.name}</span>
										<span class="text-ink-3">
											{number(workspace.channels)}
											{workspace.channels === 1 ? 'channel' : 'channels'}, {workspace.role}
										</span>
									</li>
								{/each}
							</ul>
						{/if}
					</li>
				{:else}
					<Empty title="No organization" note="This customer has not finished setting up." />
				{/each}
			</ul>
		</Panel>

		<Panel title="Latest posts" flush>
			{#if data.posts.length}
				<Table
					label="Latest posts"
					columns={[
						{ label: 'Network' },
						{ label: 'Result' },
						{ label: 'Workspace', class: 'max-md:hidden' },
						{ label: 'When', class: 'max-sm:hidden' },
						{ label: 'Open', silent: true, class: 'max-sm:hidden' }
					]}
				>
					{#each data.posts as post (post.id)}
						<tr>
							<td><Network network={post.platform} /></td>
							<td>
								<ResultBadge status={post.status} />
								<span class="mt-1 block text-[0.8rem] text-ink-3 sm:hidden">
									{clock.moment(post.at)}
								</span>
								{#if post.status !== 'published' && post.error_message}
									<p class="mt-1 max-w-80 text-[0.8rem] text-ink-3">{post.error_message}</p>
								{/if}
							</td>
							<td class="text-ink-2 max-md:hidden">{post.workspace}</td>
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

	<div class="min-w-0 space-y-5">
		<Panel title="Channels" flush>
			{#if data.channels.length}
				<Paged rows={data.channels} size={8}>
					{#snippet children(rows)}
						<ul class="pb-3">
							{#each rows as channel (channel.id)}
								<li class="flex items-center gap-3 px-5 py-2">
									<Channel
										network={channel.platform}
										title={channel.account_username || 'No name'}
										note={channel.workspace}
										off={!channel.is_active}
									/>
									{#if !channel.is_active}
										<Badge>Disconnected</Badge>
									{:else if channel.problem}
										<Badge tone="bad">Reconnect</Badge>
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
		<Panel title="Signed in on" flush>
			{#if data.sessions.length}
				<Paged rows={data.sessions} size={5}>
					{#snippet children(rows)}
						<ul class="pb-3">
							{#each rows as session (session.id)}
								<li class="px-5 py-2">
									<p class="font-medium">{device(session.user_agent)}</p>
									<p class="text-[0.8rem] text-ink-3">
										{session.ip_address || 'Unknown address'},
										{ago(session.last_used_at ?? session.created_at)}
									</p>
								</li>
							{/each}
						</ul>
					{/snippet}
				</Paged>
			{:else}
				<Empty title="Not signed in" />
			{/if}
		</Panel>
	</div>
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
			bind:value={plan}
			options={[
				{ value: 'free', label: 'Free' },
				{ value: 'essentials', label: 'Essentials' },
				{ value: 'team', label: 'Team' }
			]}
		/>
		{#if plan !== 'free'}
			<Field
				label="Channels"
				hint="Channels past this number are locked until the plan covers them."
				name="channels"
				type="number"
				min="1"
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
			bind:value={days}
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
