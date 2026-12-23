<script lang="ts">
	import { goto } from '$app/navigation';
	import Search from '@lucide/svelte/icons/search';
	import { ago, number, useClock } from '#lib/format.ts';
	import { PLAN_NAMES, PLANS } from '#lib/plans.ts';
	import Avatar from '#lib/ui/avatar.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import PlanBadge from '#lib/ui/plan-badge.svelte';
	import Select from '#lib/ui/select.svelte';
	import Table from '#lib/ui/table.svelte';

	let { data } = $props();
	const clock = useClock();
	let form: HTMLFormElement;
	let timer: ReturnType<typeof setTimeout>;

	/** Writes the filters into the address; the ones at their default stay out of it. */
	function apply() {
		clearTimeout(timer);
		const query = new URLSearchParams();
		for (const [name, value] of new FormData(form)) {
			if (typeof value === 'string' && value.trim() && value !== 'newest')
				query.set(name, value.trim());
		}
		void goto(query.size ? `?${query}` : '/customers', { replace: true, reset: false });
	}
	function typed() {
		clearTimeout(timer);
		timer = setTimeout(apply, 300);
	}
	const filtered = $derived(Boolean(data.query.search || data.query.plan));
</script>

<Head
	title="Customers"
	note={data.total === 1 ? '1 customer' : `${number(data.total)} customers`}
/>

<Panel flush>
	<form
		bind:this={form}
		class="flex flex-wrap items-center gap-2 px-5 pt-1 pb-4"
		onsubmit={(event) => {
			event.preventDefault();
			apply();
		}}
	>
		<label class="relative min-w-0 flex-1 basis-64">
			<span class="sr-only">Search customers</span>
			<Search
				class="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-3"
			/>
			<input
				type="search"
				name="search"
				value={data.query.search}
				oninput={typed}
				placeholder="Search by name, email or workspace"
				class="h-9 w-full rounded-lg border border-line-strong bg-panel ps-9 pe-3 outline-none placeholder:text-ink-3 focus:border-brand"
			/>
		</label>
		<Select
			label="Plan"
			hideLabel
			name="plan"
			value={data.query.plan}
			onchange={apply}
			options={[
				{ value: '', label: 'Every plan' },
				...PLANS.map((plan) => ({ value: plan, label: PLAN_NAMES[plan] }))
			]}
		/>
		<Select
			label="Order"
			hideLabel
			name="sort"
			value={data.query.sort}
			onchange={apply}
			options={[
				{ value: 'newest', label: 'Newest first' },
				{ value: 'active', label: 'Last active first' },
				{ value: 'posts', label: 'Most posts first' }
			]}
		/>
	</form>
	{#if data.customers.length}
		<Table
			label="Customers"
			columns={[
				{ label: 'Customer' },
				{ label: 'Plan' },
				{ label: 'Channels', end: true },
				{ label: 'Posts', end: true },
				{ label: 'Last active' },
				{ label: 'Joined' }
			]}
		>
			{#each data.customers as customer (customer.id)}
				<tr class="relative">
					<td>
						<span class="flex items-center gap-3">
							<Avatar name={customer.display_name || customer.email} src={customer.avatar_url} />
							<span class="min-w-0">
								<a
									href="/customers/{customer.id}"
									class="block max-w-72 truncate font-medium after:absolute after:inset-0"
								>
									{customer.display_name || customer.email}
								</a>
								<span class="block max-w-72 truncate text-[0.8rem] text-ink-3">
									{customer.email}
								</span>
							</span>
						</span>
					</td>
					<td><PlanBadge plan={customer.plan} /></td>
					<td class="text-end tabular-nums">{number(customer.channels)}</td>
					<td class="text-end tabular-nums">{number(customer.posts)}</td>
					<td class="whitespace-nowrap text-ink-2">
						{customer.last_active_at ? ago(customer.last_active_at) : 'Never'}
					</td>
					<td class="whitespace-nowrap text-ink-2">{clock.day(customer.created_at)}</td>
				</tr>
			{/each}
		</Table>
		<Pages total={data.total} size={data.size} current={data.query.page} />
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
