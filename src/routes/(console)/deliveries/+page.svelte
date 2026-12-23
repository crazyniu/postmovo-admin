<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { address } from '#lib/address.ts';
	import Chart from '#lib/charts/chart.svelte';
	import Days from '#lib/charts/days.svelte';
	import Outcome from '#lib/charts/outcome.svelte';
	import Ring from '#lib/charts/ring.svelte';
	import { ago, dayLabel, number, percent, useClock } from '#lib/format.ts';
	import { networkName } from '#lib/networks.ts';
	import Channel from '#lib/ui/channel.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Network from '#lib/ui/network.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Period from '#lib/ui/period.svelte';
	import ResultBadge from '#lib/ui/result-badge.svelte';
	import Search from '#lib/ui/search.svelte';
	import Select from '#lib/ui/select.svelte';
	import Table from '#lib/ui/table.svelte';
	import Tabs from '#lib/ui/tabs.svelte';

	let { data } = $props();
	const clock = useClock();
	const count = (status: string) =>
		data.counts
			.filter((row) => row.status === status)
			.filter((row) => !data.query.network || row.platform === data.query.network)
			.reduce((sum, row) => sum + row.n, 0);
	const networks = $derived([...new Set(data.counts.map((row) => row.platform))].sort());
	const narrowed = $derived(Boolean(data.query.search || data.query.network));

	const totals = $derived(data.results.totals);
	const finished = $derived(totals.published + totals.failed);
	const show = (result: string, network = '') =>
		`${address(page.url, { result, network, search: null, page: null })}#list`;
	const parts = $derived([
		{
			name: 'Delivered',
			color: 'var(--chart-1)',
			value: totals.published,
			href: show('published')
		},
		{ name: 'Failed', color: 'var(--chart-bad)', value: totals.failed, href: show('failed') },
		{ name: 'Waiting', color: 'var(--chart-3)', value: totals.publishing, href: show('publishing') }
	]);
	const days = $derived(data.results.days.map(dayLabel));
	const posts = $derived([
		{ name: 'Delivered', color: 'var(--chart-1)', values: data.results.delivered },
		{ name: 'Failed', color: 'var(--chart-bad)', values: data.results.failed }
	]);
	const longest = $derived(
		Math.max(0, ...data.results.networks.map((row) => row.delivered + row.failed))
	);
</script>

<Head title="Deliveries" note="Every post on its way to a network"><Period /></Head>

<div class="grid gap-5 lg:grid-cols-6">
	<Panel title="Delivery rate" class="lg:col-span-2">
		<Ring
			label="Delivery rate"
			figure={finished ? percent(totals.published, finished) : '0'}
			note={finished ? 'delivered' : 'posts so far'}
			{parts}
		/>
		<p class="mt-3 border-t border-line pt-3 text-ink-3">
			{#if totals.scheduled}
				<a href={show('scheduled')} class="font-medium text-ink-2 hover:underline">
					{number(totals.scheduled)}
					{totals.scheduled === 1 ? 'post' : 'posts'}
				</a>
				scheduled for later
			{:else}
				Nothing is scheduled for later
			{/if}
		</p>
	</Panel>
	<Chart
		class="lg:col-span-4"
		title="Posts by day"
		figure={number(finished)}
		note="sent in {data.query.period} days"
		{days}
		series={posts}
	>
		<Days label="Posts by day" least={240} {days} series={posts} />
	</Chart>

	<Panel title="By network" class="lg:col-span-4">
		{#if data.results.networks.length}
			<ul class="grid gap-x-10 gap-y-1 {data.results.networks.length > 3 ? 'sm:grid-cols-2' : ''}">
				{#each data.results.networks as row (row.platform)}
					<li>
						<a
							href={show('', row.platform)}
							data-sveltekit-reset="false"
							class="-mx-2 block rounded-lg px-2 py-2 transition-colors hover:bg-tint"
						>
							<span class="mb-1.5 flex items-center gap-3">
								<span class="min-w-0 flex-1 font-medium">
									<Network network={row.platform} />
								</span>
								{#if row.failed}
									<span class="text-[0.8rem] text-bad tabular-nums">
										{number(row.failed)} failed
									</span>
								{/if}
								<span class="text-ink-2 tabular-nums">{number(row.delivered)}</span>
							</span>
							<Outcome good={row.delivered} bad={row.failed} {longest} />
						</a>
					</li>
				{/each}
			</ul>
		{:else}
			<Empty title="No post in this period" />
		{/if}
	</Panel>
	<Panel
		title="Why posts failed"
		note={
			data.results.reasonsTotal > 5
				? `The 5 most frequent of ${number(data.results.reasonsTotal)} reasons`
				: undefined
		}
		class="lg:col-span-2"
	>
		{#if data.results.reasons.length}
			<ul class="space-y-1">
				{#each data.results.reasons as reason (reason.platform + reason.reason)}
					<li>
						<a
							href={show('failed', reason.platform)}
							data-sveltekit-reset="false"
							class="-mx-2 flex items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-tint"
						>
							<span
								class="grid h-8 min-w-8 place-items-center rounded-lg bg-bad-wash px-2 font-display font-semibold text-bad tabular-nums"
							>
								{number(reason.n)}
							</span>
							<span class="min-w-0 flex-1">
								<span class="line-clamp-2 text-pretty">{reason.reason}</span>
								<span class="mt-0.5 block text-[0.8rem] text-ink-3">
									{networkName(reason.platform)}
								</span>
							</span>
						</a>
					</li>
				{/each}
			</ul>
		{:else}
			<Empty good icon={CircleCheck} title="No post failed" />
		{/if}
	</Panel>
</div>

<Panel flush class="mt-5 scroll-mt-20 lg:scroll-mt-5" id="list">
	<div class="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
		<Tabs
			label="Result"
			name="result"
			options={[
				{
					value: '',
					label: 'Sent',
					count: count('published') + count('failed') + count('publishing')
				},
				{ value: 'published', label: 'Delivered', count: count('published') },
				{ value: 'failed', label: 'Failed', count: count('failed'), bad: true },
				{ value: 'publishing', label: 'Waiting', count: count('publishing') },
				{ value: 'scheduled', label: 'Scheduled', count: count('scheduled') }
			]}
		/>
		<div class="flex flex-wrap items-center gap-2 max-sm:w-full">
			<Search
				label="Search deliveries"
				placeholder="Email, workspace or channel"
				value={data.query.search}
			/>
			<Select
				class="max-sm:flex-1 sm:w-44"
				label="Network"
				hideLabel
				value={data.query.network}
				onpick={(network) =>
					goto(address(page.url, { network, page: null }), { replace: true, reset: false })
				}
				options={[
					{ value: '', label: 'Every network' },
					...networks.map((network) => ({ value: network, label: networkName(network) }))
				]}
			/>
		</div>
	</div>
	{#if data.deliveries.length}
		<Table
			label="Deliveries"
			columns={[
				{ label: 'Channel' },
				{ label: 'Result' },
				{ label: 'Customer', class: 'max-md:hidden' },
				{ label: 'When', class: 'max-sm:hidden' },
				{ label: 'Open', silent: true, class: 'max-sm:hidden' }
			]}
		>
			{#each data.deliveries as row (row.id)}
				<tr>
					<td class="max-w-40 lg:max-w-56 xl:min-w-44">
						<Channel
							network={row.platform}
							title={row.account_username || 'Channel removed'}
							note={networkName(row.platform)}
						/>
					</td>
					<td class="max-sm:w-full xl:min-w-64">
						<ResultBadge status={row.status} />
						<span class="mt-1 block text-[0.8rem] text-ink-3 sm:hidden">
							{clock.moment(row.at)}
						</span>
						{#if row.status !== 'published' && row.error_message}
							<p class="mt-1.5 max-w-md text-[0.8rem] text-ink-2">{row.error_message}</p>
							{#if row.error_retry_at && row.status === 'publishing'}
								<p class="mt-0.5 text-[0.8rem] text-ink-3">
									Checked again {ago(row.error_retry_at)}
								</p>
							{/if}
						{/if}
					</td>
					<td class="max-md:hidden">
						{#if row.user_id}
							<a
								href="/customers/{row.user_id}"
								class="block max-w-64 truncate font-medium hover:underline"
							>
								{row.email}
							</a>
						{:else}
							<span class="text-ink-3">Account deleted</span>
						{/if}
						<span class="block max-w-64 truncate text-[0.8rem] text-ink-3">{row.workspace}</span>
					</td>
					<td class="whitespace-nowrap text-ink-2 max-sm:hidden">{clock.moment(row.at)}</td>
					<td class="text-end max-sm:hidden">
						{#if row.external_url?.startsWith('https://')}
							<a
								href={row.external_url}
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
		<Pages total={data.total} size={data.query.size} current={data.query.page} />
	{:else}
		<Empty
			title="No post here"
			note={
				narrowed ? 'Try another search or network.' : 'Choose a longer period or another result.'
			}
		/>
	{/if}
</Panel>
