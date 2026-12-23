<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { address } from '#lib/address.ts';
	import { ago, number, useClock } from '#lib/format.ts';
	import { PLAN_NAMES, PLANS } from '#lib/plans.ts';
	import Avatar from '#lib/ui/avatar.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import PlanBadge from '#lib/ui/plan-badge.svelte';
	import Search from '#lib/ui/search.svelte';
	import Select from '#lib/ui/select.svelte';
	import Table from '#lib/ui/table.svelte';

	let { data } = $props();
	const clock = useClock();
	const choose = (name: string, value: string) =>
		goto(address(page.url, { [name]: value, page: null }), { replace: true, reset: false });
	const filtered = $derived(Boolean(data.query.search || data.query.plan));
</script>

<Head
	title="Customers"
	note={data.total === 1 ? '1 customer' : `${number(data.total)} customers`}
/>

<Panel flush>
	<div class="flex flex-wrap items-center gap-2 px-5 py-4">
		<Search
			label="Search customers"
			placeholder="Name, email or workspace"
			value={data.query.search}
		/>
		<div class="flex flex-1 gap-2 sm:justify-end">
			<Select
				label="Plan"
				hideLabel
				class="max-sm:flex-1 sm:w-36"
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
				class="max-sm:flex-1 sm:w-44"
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
				{ label: 'Channels', end: true, class: 'max-md:hidden' },
				{ label: 'Posts', end: true, class: 'max-md:hidden' },
				{ label: 'Last active', class: 'max-sm:hidden md:ps-10!' },
				{ label: 'Joined', class: 'max-md:hidden' }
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
					<td><PlanBadge plan={customer.plan} /></td>
					<td class="text-end tabular-nums max-md:hidden">{number(customer.channels)}</td>
					<td class="text-end tabular-nums max-md:hidden">{number(customer.posts)}</td>
					<td class="whitespace-nowrap text-ink-2 max-sm:hidden md:ps-10!">
						{customer.last_active_at ? ago(customer.last_active_at) : 'Never'}
					</td>
					<td class="whitespace-nowrap text-ink-2 max-md:hidden">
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
					? 'Try another name, or choose every plan.'
					: 'Customers appear here as soon as they create an account.'
			}
		/>
	{/if}
</Panel>
