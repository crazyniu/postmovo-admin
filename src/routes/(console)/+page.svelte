<script lang="ts">
	import ArrowDownRight from '@lucide/svelte/icons/arrow-down-right';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Bars from '#lib/charts/bars.svelte';
	import Chart from '#lib/charts/chart.svelte';
	import Days from '#lib/charts/days.svelte';
	import PlanBar from '#lib/charts/plan-bar.svelte';
	import { ago, money, number, percent, short } from '#lib/format.ts';
	import Avatar from '#lib/ui/avatar.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Network from '#lib/ui/network.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Period from '#lib/ui/period.svelte';

	let { data } = $props();
	const totals = $derived(data.totals);

	const tiles = $derived([
		{
			label: 'Customers',
			value: short(totals.customers),
			href: '/customers',
			note: `${number(totals.new_now)} new in ${data.period} days`
		},
		{
			label: 'Active this week',
			value: short(totals.active),
			href: '/customers?sort=active',
			note: `${percent(totals.active, totals.customers)} of customers`
		},
		{
			label: 'Connected channels',
			value: short(totals.channels),
			href: '/channels',
			note: `in ${number(totals.workspaces)} workspaces`
		},
		{
			label: 'Posts delivered',
			value: short(totals.delivered),
			href: '/deliveries?result=published',
			note: `in ${data.period} days`,
			change: totals.delivered - totals.deliveredBefore
		},
		{
			label: 'Monthly revenue',
			value: money(totals.revenue),
			href: '/billing',
			note: totals.paying
				? `from ${number(totals.paying)} paying customers`
				: 'No paying customer yet'
		}
	]);

	const attention = $derived(
		[
			{
				n: totals.failed,
				one: 'post could not be delivered',
				many: 'posts could not be delivered',
				note: `in the last ${data.period} days`,
				href: `/deliveries?result=failed${data.period === 30 ? '' : `&days=${data.period}`}`
			},
			{
				n: totals.reconnect,
				one: 'channel has to be connected again',
				many: 'channels have to be connected again',
				note: 'its sign-in ended at the network',
				href: '/channels'
			},
			{
				n: totals.stuck_jobs,
				one: 'background job is late',
				many: 'background jobs are late',
				note: 'by more than ten minutes',
				href: '/system'
			},
			{
				n: totals.failed_jobs,
				one: 'background job failed',
				many: 'background jobs failed',
				note: 'in the last 7 days',
				href: '/system'
			}
		].filter((item) => item.n > 0)
	);
	const all = $derived(totals.delivered + totals.failed);
</script>

<Head title="Overview"><Period /></Head>

<div
	class="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-3 xl:grid-cols-5"
>
	{#each tiles as tile (tile.label)}
		<a
			href={tile.href}
			class="group bg-panel p-5 transition-colors hover:bg-sunken max-xl:last:col-span-full xl:p-6"
		>
			<p class="text-ink-2">{tile.label}</p>
			<p class="mt-1.5 font-display text-[1.9rem] leading-none font-semibold tracking-[-0.03em]">
				{tile.value}
			</p>
			<p class="mt-2.5 text-[0.8rem] text-ink-3">
				{#if tile.change}
					<span class="font-medium {tile.change > 0 ? 'text-good' : 'text-bad'}">
						{#if tile.change > 0}
							<ArrowUpRight class="-mt-0.5 inline size-3.5" />
						{:else}
							<ArrowDownRight class="-mt-0.5 inline size-3.5" />
						{/if}{number(Math.abs(tile.change))}
					</span>
					{tile.change > 0 ? 'more' : 'fewer'} than before
				{:else}
					{tile.note}
				{/if}
			</p>
		</a>
	{/each}
</div>

<div class="mt-5 grid gap-5 lg:grid-cols-3">
	<Chart
		class="lg:col-span-2"
		title="Posts by day"
		figure={all ? percent(totals.delivered, all) : 'No posts yet'}
		note={all ? 'reached their network' : undefined}
		days={data.days}
		series={[
			{ name: 'Delivered', color: 'var(--chart-1)', values: data.delivered },
			{ name: 'Failed', color: 'var(--chart-bad)', values: data.failed }
		]}
	>
		<Days
			kind="columns"
			label="Posts by day"
			days={data.days}
			series={[
				{ name: 'Delivered', color: 'var(--chart-1)', values: data.delivered },
				{ name: 'Failed', color: 'var(--chart-bad)', values: data.failed }
			]}
		/>
	</Chart>

	<Panel title="Needs attention" flush>
		{#if attention.length}
			<ul class="pb-2">
				{#each attention as item (item.many)}
					<li>
						<a href={item.href} class="flex items-center gap-3.5 px-5 py-3 hover:bg-sunken">
							<span
								class="grid h-9 min-w-9 place-items-center rounded-lg bg-bad-wash px-2 font-display font-semibold text-bad tabular-nums"
							>
								{short(item.n)}
							</span>
							<span class="min-w-0 flex-1">
								<span class="block font-medium">{item.n === 1 ? item.one : item.many}</span>
								<span class="block text-[0.8rem] text-ink-3">{item.note}</span>
							</span>
							<ChevronRight class="size-4 shrink-0 text-ink-3" />
						</a>
					</li>
				{/each}
			</ul>
		{:else}
			<div class="flex flex-col items-center gap-2 px-5 pt-10 pb-14 text-center">
				<CircleCheck class="size-8 text-good" />
				<p class="font-medium">Nothing to do</p>
				<p class="text-ink-3">Posts, channels and background jobs all run as they should.</p>
			</div>
		{/if}
	</Panel>

	<Chart
		class="lg:col-span-2"
		title="New customers"
		figure={number(totals.new_now)}
		note="in {data.period} days, {number(totals.new_before)} in the {data.period} before"
		days={data.days}
		series={[{ name: 'New customers', color: 'var(--chart-1)', values: data.signUps }]}
	>
		<Days
			kind="area"
			label="New customers by day"
			days={data.days}
			series={[{ name: 'New customers', color: 'var(--chart-1)', values: data.signUps }]}
		/>
	</Chart>

	<Panel title="Plans">
		<PlanBar counts={data.plans} />
		<p class="mt-5 border-t border-line pt-4 text-ink-3">
			{number(totals.scheduled)}
			{totals.scheduled === 1 ? 'post is' : 'posts are'} scheduled for later.
		</p>
	</Panel>

	<Panel title="Channels by network" class="lg:col-span-2">
		{#if data.networks.length}
			<Bars rows={data.networks.slice(0, 10).map((row) => ({ key: row.platform, value: row.n }))}>
				{#snippet name(key)}<Network network={key} />{/snippet}
			</Bars>
		{:else}
			<Empty title="No channel is connected yet" />
		{/if}
	</Panel>

	<Panel title="Newest customers" flush>
		<ul class="pb-2">
			{#each data.newest as customer (customer.id)}
				<li>
					<a
						href="/customers/{customer.id}"
						class="flex items-center gap-3 px-5 py-2.5 hover:bg-sunken"
					>
						<Avatar name={customer.display_name || customer.email} src={customer.avatar_url} />
						<span class="min-w-0 flex-1">
							<span class="block truncate font-medium">
								{customer.display_name || customer.email}
							</span>
							<span class="block truncate text-[0.8rem] text-ink-3">{customer.email}</span>
						</span>
						<span class="shrink-0 text-[0.8rem] text-ink-3">{ago(customer.created_at)}</span>
					</a>
				</li>
			{:else}
				<Empty title="No customer yet" />
			{/each}
		</ul>
	</Panel>
</div>
