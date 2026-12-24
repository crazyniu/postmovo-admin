<script lang="ts">
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { address } from '#lib/address.ts';
	import { ago, number, percent, short, useClock } from '#lib/format.ts';
	import { PLAN_NAMES, PLANS, STORE_NAMES } from '#lib/plans.ts';
	import {
		METHOD_NAMES,
		METHODS,
		signUpLine,
		sourceName,
		sourceOfKey,
		SURFACE_NAMES,
		SURFACES
	} from '#lib/sign-ups.ts';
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

	const filtered = $derived(
		Boolean(
			data.query.search ||
			data.query.plan ||
			data.query.state ||
			data.query.via ||
			data.query.source
		)
	);
	const sourceOption = (key: string) => {
		const from = sourceOfKey(key);
		return { value: key, label: from ? sourceName(from.source, from.medium) : key };
	};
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
			label: 'Paying',
			value: short(counts.paying),
			href: '/billing?group=paying',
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
				{ value: 'paying', label: 'Paying', count: counts.paying },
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
				label="Signed up on or with"
				hideLabel
				class="max-sm:flex-1 sm:w-38"
				value={data.query.via}
				onpick={(via) => choose('via', via)}
				options={[
					{ value: '', label: 'Any sign-up' },
					...SURFACES.map((surface) => ({ value: surface, label: SURFACE_NAMES[surface] })),
					...METHODS.map((method) => ({ value: method, label: `With ${METHOD_NAMES[method]}` }))
				]}
			/>
			<Select
				label="Came from"
				hideLabel
				class="max-sm:flex-1 sm:w-38"
				value={data.query.source}
				onpick={(source) => choose('source', source)}
				options={[
					{ value: '', label: 'Every source' },
					...[...new Set([...data.sources, data.query.source])].filter(Boolean).map(sourceOption)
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
				{ label: 'Pays in', class: 'max-sm:hidden' },
				{ label: 'Signed up', class: 'max-lg:hidden' },
				{ label: 'Channels', class: 'max-md:hidden' },
				{ label: 'Posts', end: true, class: 'max-md:hidden' },
				{ label: 'Last active', class: 'max-sm:hidden xl:ps-10!' }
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
					<td class="whitespace-nowrap max-sm:hidden">
						{#if customer.store}
							{STORE_NAMES[customer.store]}
						{:else}
							<span class="text-ink-3">
								{customer.plan === 'free' || customer.plan === 'trial' ? 'Not yet' : 'Given by you'}
							</span>
						{/if}
					</td>
					<td class="max-lg:hidden">
						<span class="block whitespace-nowrap">
							{SURFACE_NAMES[customer.surface]}, {clock.day(customer.created_at)}
						</span>
						<span class="block max-w-56 truncate text-[0.8rem] text-ink-3">
							{signUpLine(customer.method, customer.source, customer.medium)}
						</span>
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
				</tr>
			{/each}
		</Table>
		<Pages total={data.total} size={data.query.size} current={data.query.page} />
	{:else}
		<Empty
			title={filtered ? 'Nobody matches' : 'No customer yet'}
			note={
				filtered
					? 'Try another name, group, plan or source.'
					: 'Customers appear here as soon as they create an account.'
			}
		/>
	{/if}
</Panel>
