<script lang="ts">
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { address } from '#lib/address.ts';
	import { ago, number, percent, short, useClock } from '#lib/format.ts';
	import { PLAN_NAMES, PLANS } from '#lib/plans.ts';
	import Avatar from '#lib/ui/avatar.svelte';
	import Badge from '#lib/ui/badge.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Marks from '#lib/ui/marks.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import PlanBadge from '#lib/ui/plan-badge.svelte';
	import Search from '#lib/ui/search.svelte';
	import Select from '#lib/ui/select.svelte';
	import Stats from '#lib/ui/stats.svelte';
	import Table from '#lib/ui/table.svelte';
	import Tabs from '#lib/ui/tabs.svelte';
	import Toast from '#lib/ui/toast.svelte';

	let { data } = $props();
	const clock = useClock();
	const choose = (name: string, value: string) =>
		goto(address(page.url, { [name]: value, page: null }), { replace: true, reset: false });

	// The page of an account that was deleted leads here.
	let deleted = $state(false);
	afterNavigate(({ to }) => {
		if (!to?.url.searchParams.has('deleted')) return;
		deleted = true;
		void goto(address(to.url, { deleted: null }), { replace: true, reset: false });
	});

	const filtered = $derived(Boolean(data.query.search || data.query.plan || data.query.state));
	const counts = $derived(data.counts);
	const ofAll = (n: number) =>
		counts.everyone ? `${percent(n, counts.everyone)} of customers` : 'No customer yet';
	const stats = $derived([
		{
			label: 'Customers',
			value: short(counts.everyone),
			change: counts.added,
			note: counts.added ? 'new in 30 days' : 'None new in 30 days'
		},
		{ label: 'Active this week', value: short(counts.active), note: ofAll(counts.active) },
		{
			label: 'Sent a post',
			value: short(counts.everyone - counts.silent),
			note: ofAll(counts.everyone - counts.silent)
		},
		{
			label: 'Above the Free plan',
			value: short(counts.above_free),
			href: '/billing',
			note: counts.trial
				? `${number(counts.trial)} more ${counts.trial === 1 ? 'is' : 'are'} on a trial`
				: 'Nobody is on a trial'
		}
	]);
</script>

<Head title="Customers" />

<Toast text={deleted ? 'The account is deleted.' : ''} of={deleted} />

<Stats {stats} class="mb-5" />

<Panel flush>
	<div class="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
		<Tabs
			label="Group"
			name="state"
			options={[
				{ value: '', label: 'All', count: counts.everyone },
				{ value: 'active', label: 'Active', count: counts.active },
				{ value: 'silent', label: 'Never posted', count: counts.silent },
				{ value: 'disabled', label: 'Disabled', count: counts.disabled, bad: true }
			]}
		/>
		<div class="flex flex-wrap items-center gap-2 max-sm:w-full">
			<Search
				label="Search customers"
				placeholder="Name, email or workspace"
				value={data.query.search}
			/>
			<Select
				label="Plan"
				hideLabel
				class="max-sm:flex-1 sm:w-34"
				value={data.query.plan}
				onpick={(plan) => choose('plan', plan)}
				options={[
					{ value: '', label: 'Every plan' },
					...PLANS.map((plan) => ({ value: plan, label: PLAN_NAMES[plan] }))
				]}
			/>
			<Select
				label="Order"
				hideLabel
				class="max-sm:flex-1 sm:w-42"
				value={data.query.sort}
				onpick={(sort) => choose('sort', sort === 'newest' ? '' : sort)}
				options={[
					{ value: 'newest', label: 'Newest first' },
					{ value: 'active', label: 'Last active first' },
					{ value: 'posts', label: 'Most posts first' }
				]}
			/>
		</div>
	</div>
	{#if data.customers.length}
		<Table
			label="Customers"
			columns={[
				{ label: 'Customer' },
				{ label: 'Plan' },
				{ label: 'Channels', class: 'max-md:hidden' },
				{ label: 'Posts', end: true, class: 'max-md:hidden' },
				{ label: 'Last active', class: 'max-sm:hidden xl:ps-10!' },
				{ label: 'Joined', class: 'max-xl:hidden' }
			]}
		>
			{#each data.customers as customer (customer.id)}
				<tr class="relative">
					<td class="max-sm:w-full max-sm:max-w-0">
						<span class="flex items-center gap-3">
							<Avatar name={customer.display_name || customer.email} src={customer.avatar_url} />
							<span class="min-w-0">
								<a
									href="/customers/{customer.id}"
									class="block truncate sm:max-w-72 font-medium after:absolute after:inset-0"
								>
									{customer.display_name || customer.email}
								</a>
								<span class="block truncate sm:max-w-72 text-[0.8rem] text-ink-3">
									{customer.email}
								</span>
							</span>
						</span>
					</td>
					<td>
						{#if customer.deletion_requested_at}
							<Badge tone="bad">Being deleted</Badge>
						{:else if customer.disabled_at}
							<Badge tone="bad">Disabled</Badge>
						{:else}
							<PlanBadge plan={customer.plan} />
						{/if}
					</td>
					<td class="max-md:hidden">
						<span class="flex items-center gap-3">
							<span class="w-5 text-end tabular-nums">{number(customer.channels)}</span>
							<Marks networks={customer.networks} />
						</span>
					</td>
					<td class="text-end tabular-nums max-md:hidden">{number(customer.posts)}</td>
					<td class="whitespace-nowrap text-ink-2 max-sm:hidden xl:ps-10!">
						{customer.last_active_at ? ago(customer.last_active_at) : 'Never'}
					</td>
					<td class="whitespace-nowrap text-ink-2 max-xl:hidden">
						{clock.day(customer.created_at)}
					</td>
				</tr>
			{/each}
		</Table>
		<Pages total={data.total} size={data.query.size} current={data.query.page} />
	{:else}
		<Empty
			title={filtered ? 'Nobody matches' : 'No customer yet'}
			note={
				filtered
					? 'Try another name, group or plan.'
					: 'Customers appear here as soon as they create an account.'
			}
		/>
	{/if}
</Panel>
