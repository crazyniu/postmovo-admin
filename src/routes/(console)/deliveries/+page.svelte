<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { address } from '#lib/address.ts';
	import { ago, number, useClock } from '#lib/format.ts';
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

	const most = $derived(Math.max(1, ...data.reasons.map((reason) => reason.n)));
	const narrowed = $derived(Boolean(data.query.search || data.query.network));
</script>

<Head title="Deliveries" note="Every post on its way to a network"><Period /></Head>

{#if data.reasons.length}
	<Panel title="Why posts failed" class="mb-5" flush>
		<ul class="pb-3">
			{#each data.reasons as reason (reason.platform + reason.reason)}
				<li
					class="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-x-3 px-5 py-2 sm:grid-cols-[1rem_minmax(0,1fr)_12rem_2rem]"
				>
					<Network network={reason.platform} name={false} />
					<span class="text-ink-2">{reason.reason}</span>
					<span class="h-1.5 rounded-full bg-sunken max-sm:hidden" aria-hidden="true">
						<span
							class="block h-full rounded-full bg-[var(--chart-bad)]"
							style="width: {(reason.n / most) * 100}%"
						></span>
					</span>
					<span class="text-end font-medium tabular-nums">{number(reason.n)}</span>
				</li>
			{/each}
		</ul>
	</Panel>
{/if}

<Panel flush>
	<div class="space-y-3 px-5 py-4">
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
		<div class="flex flex-wrap items-center gap-2">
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
					<td class="max-w-40 sm:max-w-56 sm:min-w-44">
						<Channel
							network={row.platform}
							title={row.account_username || 'Channel removed'}
							note={networkName(row.platform)}
						/>
					</td>
					<td class="max-sm:w-full sm:min-w-64">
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
