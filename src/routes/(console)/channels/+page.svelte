<script lang="ts">
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Chart from '#lib/charts/chart.svelte';
	import Days from '#lib/charts/days.svelte';
	import Spark from '#lib/charts/spark.svelte';
	import { dayLabel, number, percent, short, words } from '#lib/format.ts';
	import { networkName } from '#lib/networks.ts';
	import Badge, { type Tone } from '#lib/ui/badge.svelte';
	import Channel from '#lib/ui/channel.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Network from '#lib/ui/network.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Period from '#lib/ui/period.svelte';
	import Stats from '#lib/ui/stats.svelte';

	let { data } = $props();
	const query = $derived(data.period === 30 ? '' : `&days=${data.period}`);
	const sum = (key: 'sent' | 'lost') => data.networks.reduce((all, row) => all + row[key], 0);
	const posts = $derived(sum('sent') + sum('lost'));
	const days = $derived(data.days.map(dayLabel));
	const growth = $derived([{ name: 'Connected', color: 'var(--chart-1)', values: data.growth }]);

	const stats = $derived([
		{
			label: 'Connected channels',
			value: short(data.totals.connected),
			change: data.totals.added,
			note: data.totals.added ? `new in ${data.period} days` : `None new in ${data.period} days`
		},
		{
			label: 'Networks in use',
			value: number(data.networks.filter((row) => row.connected > 0).length),
			note: data.networks[0]?.connected
				? `${networkName(data.networks[0].platform)} has the most`
				: ''
		},
		{
			label: 'Customers with a channel',
			value: short(data.totals.connecting),
			note: data.totals.everyone
				? `${percent(data.totals.connecting, data.totals.everyone)} of ${number(data.totals.everyone)}`
				: ''
		},
		{
			label: 'Posts delivered',
			value: posts ? percent(sum('sent'), posts) : '0',
			href: `/deliveries${query.replace('&', '?')}`,
			note: posts ? `${short(sum('sent'))} of ${short(posts)}` : `None in ${data.period} days`
		}
	]);

	type Row = (typeof data.networks)[number];
	/** How a network does, in one word a person can act on. */
	function health(row: Row): { text: string; tone: Tone } {
		const all = row.sent + row.lost;
		if (row.again) return { text: `Reconnect ${number(row.again)}`, tone: 'warn' };
		if (all === 0) return { text: 'No posts', tone: 'neutral' };
		if (row.lost / all >= 0.2) return { text: 'Often fails', tone: 'bad' };
		if (row.lost / all > 0.05) return { text: 'Some fail', tone: 'warn' };
		return { text: 'Works', tone: 'good' };
	}
</script>

<Head title="Channels" note="The networks customers connect, and how they do"><Period /></Head>

<Stats {stats} />

<div class="mt-5 grid gap-5 lg:grid-cols-5">
	<Chart
		class="lg:col-span-3"
		title="Connected channels"
		figure={number(data.totals.connected)}
		note="today"
		{days}
		series={growth}
	>
		<Days area label="Connected channels by day" {days} series={growth} />
	</Chart>
	<Panel
		title="Must be reconnected"
		note={data.broken.length ? 'Only the customer can do this' : undefined}
		flush
		class="lg:col-span-2"
	>
		{#if data.broken.length}
			<ul class="pb-2">
				{#each data.broken as row (row.id)}
					<li>
						<svelte:element
							this={row.user_id ? 'a' : 'div'}
							href={row.user_id ? `/customers/${row.user_id}` : undefined}
							title={row.problem.includes(' ') ? row.problem : words(row.problem)}
							class="flex items-center gap-3 px-5 py-2 transition-colors hover:bg-tint"
						>
							<Channel
								network={row.platform}
								title={row.account_username || 'No name'}
								note={row.email ?? row.workspace}
							/>
							<Badge tone="warn">{networkName(row.platform)}</Badge>
						</svelte:element>
					</li>
				{/each}
			</ul>
			<Pages
				small
				name="again"
				total={data.brokenTotal}
				size={data.brokenSize}
				current={data.brokenPage}
			/>
		{:else}
			<Empty
				good
				icon={CircleCheck}
				title="Every channel is signed in"
				note="A channel whose sign-in at the network ends appears here."
			/>
		{/if}
	</Panel>
</div>

<div class="mt-8 mb-4 flex items-baseline justify-between gap-4">
	<h2 class="text-lg">Networks</h2>
	<p class="flex items-center gap-4 text-[0.8rem] text-ink-3">
		<span class="flex items-center gap-1.5">
			<span class="size-2.5 rounded-[3px] bg-[var(--chart-1)]"></span>Delivered
		</span>
		<span class="flex items-center gap-1.5">
			<span class="size-2.5 rounded-[3px] bg-[var(--chart-bad)]"></span>Failed
		</span>
	</p>
</div>
{#if data.networks.length}
	<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
		{#each data.networks as row (row.platform)}
			{const all = $derived(row.sent + row.lost)}
			{const state = $derived(health(row))}
			<li>
				<a
					href="/deliveries?network={row.platform}{query}#list"
					class="flex h-full flex-col rounded-2xl border border-line bg-panel p-4 transition-colors hover:border-line-strong hover:bg-tint"
				>
					<span class="flex items-center gap-2.5">
						<span class="grid size-9 shrink-0 place-items-center rounded-xl bg-sunken">
							<Network network={row.platform} name={false} />
						</span>
						<span class="min-w-0 flex-1 truncate font-medium">{networkName(row.platform)}</span>
						<Badge tone={state.tone}>{state.text}</Badge>
					</span>
					<span class="mt-4 flex items-end justify-between gap-3">
						<span>
							<span
								class="block font-display text-[1.7rem] leading-none font-semibold tracking-[-0.03em]"
							>
								{number(row.connected)}
							</span>
							<span class="mt-1.5 flex items-center gap-1.5 text-[0.8rem] text-ink-3">
								{row.connected === 1 ? 'channel' : 'channels'}
								{#if row.added}
									<span class="inline-flex items-center font-medium text-good tabular-nums">
										<ArrowUpRight class="size-3.5" /><span class="sr-only">New:</span>{number(
											row.added
										)}
									</span>
								{/if}
							</span>
						</span>
						<span class="text-end">
							<span class="block leading-none font-medium tabular-nums">
								{all ? percent(row.sent, all) : ''}
							</span>
							<span class="mt-1.5 block text-[0.8rem] text-ink-3">
								{all ? 'delivered' : ''}
							</span>
						</span>
					</span>
					<span class="mt-4 block">
						<Spark
							delivered={row.delivered}
							failed={row.failed}
							label="{number(row.sent)} delivered and {number(
								row.lost
							)} failed in {data.period} days"
						/>
					</span>
					<span class="mt-2.5 flex justify-between gap-3 text-[0.8rem] text-ink-3 tabular-nums">
						<span>
							{number(row.workspaces)}
							{row.workspaces === 1 ? 'workspace' : 'workspaces'}
						</span>
						<span>
							{all ? `${number(all)} ${all === 1 ? 'post' : 'posts'}` : ''}{#if row.lost}
								, <span class="text-bad">{number(row.lost)} failed</span>
							{/if}
						</span>
					</span>
				</a>
			</li>
		{/each}
	</ul>
{:else}
	<Panel><Empty title="No channel is connected yet" /></Panel>
{/if}
