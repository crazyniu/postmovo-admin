<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Bars from '#lib/charts/bars.svelte';
	import Chart from '#lib/charts/chart.svelte';
	import Days from '#lib/charts/days.svelte';
	import PlanBar from '#lib/charts/plan-bar.svelte';
	import { ago, dayLabel, money, number, percent, short } from '#lib/format.ts';
	import Avatar from '#lib/ui/avatar.svelte';
	import Channel from '#lib/ui/channel.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Network from '#lib/ui/network.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Period from '#lib/ui/period.svelte';
	import ResultBadge from '#lib/ui/result-badge.svelte';
	import Stats from '#lib/ui/stats.svelte';

	let { data } = $props();
	const totals = $derived(data.totals);
	const days = $derived(data.days.map(dayLabel));
	const kept = $derived(data.period === 30 ? '' : `&days=${data.period}`);

	const change = $derived(totals.delivered - totals.deliveredBefore);
	const stats = $derived([
		{
			label: 'Customers',
			value: short(totals.customers),
			href: '/customers',
			change: totals.new_now,
			note: totals.new_now ? `new in ${data.period} days` : `None new in ${data.period} days`
		},
		{
			label: 'Active this week',
			value: short(totals.active),
			href: '/customers?state=active',
			note: totals.customers ? `${percent(totals.active, totals.customers)} of customers` : ''
		},
		{
			label: 'Connected channels',
			value: short(totals.channels),
			href: '/channels',
			change: totals.new_channels,
			note: totals.new_channels ? `new in ${data.period} days` : `None new in ${data.period} days`
		},
		{
			label: 'Posts delivered',
			value: short(totals.delivered),
			href: `/deliveries?result=published${kept}`,
			change,
			note: change ? `from ${short(totals.deliveredBefore)}` : `in ${data.period} days`
		},
		{
			label: 'Monthly revenue',
			value: money(totals.revenue),
			href: '/billing',
			note: totals.paying
				? `${number(totals.paying)} paying ${totals.paying === 1 ? 'customer' : 'customers'}`
				: 'No paying customer yet'
		}
	]);

	/** What can go wrong. What is wrong stands first; the rest says that it is well. */
	const watched = $derived(
		[
			{
				n: totals.failed,
				one: 'post could not be delivered',
				many: 'posts could not be delivered',
				note: `in the last ${data.period} days`,
				well: 'Every post was delivered',
				href: `/deliveries?result=failed${kept}`
			},
			{
				n: totals.reconnect,
				one: 'channel must be reconnected',
				many: 'channels must be reconnected',
				note: 'the sign-in at the network ended',
				well: 'Every channel is signed in',
				href: '/channels'
			},
			{
				n: totals.failed_jobs,
				one: 'background job failed',
				many: 'background jobs failed',
				note: 'in the last 7 days',
				well: 'No background job failed',
				href: '/system'
			},
			{
				n: totals.stuck_jobs,
				one: 'background job is late',
				many: 'background jobs are late',
				note: 'by more than ten minutes',
				well: 'Background jobs are on time',
				href: '/system'
			}
		].toSorted((a, b) => Number(b.n > 0) - Number(a.n > 0))
	);
	const all = $derived(totals.delivered + totals.failed);
	const posts = $derived([
		{ name: 'Delivered', color: 'var(--chart-1)', values: data.delivered },
		{ name: 'Failed', color: 'var(--chart-bad)', values: data.failed }
	]);
	const joined = $derived([
		{ name: 'New customers', color: 'var(--chart-1)', values: data.signUps }
	]);
	const line = 'flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-tint';
</script>

<Head title="Overview"><Period /></Head>

<Stats {stats} />

<div class="mt-5 grid gap-5 lg:grid-cols-6">
	<Chart
		class="lg:col-span-4"
		title="Posts by day"
		figure={all ? percent(totals.delivered, all) : '0'}
		note={all ? 'reached their network' : `posts in ${data.period} days`}
		{days}
		series={posts}
	>
		<Days label="Posts by day" {days} series={posts} />
	</Chart>

	<Panel title="Needs attention" flush class="lg:col-span-2">
		<ul class="flex flex-1 flex-col justify-around pb-2.5">
			{#each watched as item (item.many)}
				<li>
					<a href={item.href} class="{line} py-3">
						{#if item.n}
							<span
								class="grid h-10 min-w-10 place-items-center rounded-xl bg-bad-wash px-2 font-display text-base font-semibold text-bad tabular-nums"
							>
								{short(item.n)}
							</span>
							<span class="min-w-0 flex-1">
								<span class="block font-medium">{item.n === 1 ? item.one : item.many}</span>
								<span class="block text-[0.8rem] text-ink-3">{item.note}</span>
							</span>
						{:else}
							<span class="grid size-10 place-items-center rounded-xl bg-good-wash text-good">
								<Check class="size-4.5" />
							</span>
							<span class="min-w-0 flex-1 text-ink-2">{item.well}</span>
						{/if}
						<ChevronRight class="size-4 shrink-0 text-ink-3" />
					</a>
				</li>
			{/each}
		</ul>
	</Panel>

	<Chart
		class="lg:col-span-2"
		title="New customers"
		figure={number(totals.new_now)}
		note="{number(totals.new_before)} in the {data.period} days before"
		{days}
		series={joined}
	>
		<Days label="New customers by day" least={196} {days} series={joined} />
	</Chart>

	<Panel title="Plans" more="/billing" class="lg:col-span-2">
		<div class="pb-4"><PlanBar counts={data.plans} /></div>
		<p class="mt-auto border-t border-line pt-4 text-ink-3">
			{totals.scheduled ? number(totals.scheduled) : 'No'}
			{totals.scheduled === 1 ? 'post is' : 'posts are'} scheduled for later
		</p>
	</Panel>

	<Panel title="Channels by network" more="/channels" class="lg:col-span-2">
		{#if data.networks.length}
			<Bars rows={data.networks.slice(0, 5).map((row) => ({ key: row.platform, value: row.n }))}>
				{#snippet name(key)}<Network network={key} />{/snippet}
			</Bars>
		{:else}
			<Empty title="No channel is connected yet" />
		{/if}
	</Panel>

	<Panel title="Newest customers" more="/customers" flush class="lg:col-span-3">
		<ul class="pb-2">
			{#each data.newest as customer (customer.id)}
				<li>
					<a href="/customers/{customer.id}" class={line}>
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

	<Panel title="Latest posts" more="/deliveries" flush class="lg:col-span-3">
		<ul class="pb-2">
			{#each data.latest as post (post.id)}
				<li>
					<a href={post.user_id ? `/customers/${post.user_id}` : '/deliveries'} class={line}>
						<Channel
							network={post.platform}
							title={post.workspace}
							note={post.email ?? 'Account deleted'}
						/>
						<ResultBadge status={post.status} />
						<span class="w-24 shrink-0 text-end text-[0.8rem] text-ink-3 max-sm:hidden">
							{ago(post.at)}
						</span>
					</a>
				</li>
			{:else}
				<Empty title="No post yet" />
			{/each}
		</ul>
	</Panel>
</div>
