<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { ago, number, useClock } from '#lib/format.ts';
	import { networkName } from '#lib/networks.ts';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Network from '#lib/ui/network.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Period from '#lib/ui/period.svelte';
	import ResultBadge from '#lib/ui/result-badge.svelte';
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

	function chooseNetwork(network: string) {
		const query = new URLSearchParams(page.url.search);
		query.delete('page');
		if (network) query.set('network', network);
		else query.delete('network');
		void goto(query.size ? `?${query}` : '/deliveries', { replace: true, reset: false });
	}
</script>

<Head title="Deliveries" note="Every post on its way to a network, without its text">
	<Period />
</Head>

{#if data.reasons.length}
	<Panel title="Why posts failed" class="mb-5" flush>
		<ul class="pb-3">
			{#each data.reasons as reason (reason.platform + reason.reason)}
				<li
					class="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 px-5 py-2 sm:grid-cols-[2rem_9rem_minmax(0,1fr)]"
				>
					<span class="text-end font-display font-semibold tabular-nums">{number(reason.n)}</span>
					<span><Network network={reason.platform} /></span>
					<span class="text-ink-2 max-sm:col-start-2">{reason.reason}</span>
				</li>
			{/each}
		</ul>
	</Panel>
{/if}

<Panel flush>
	<div class="flex flex-wrap items-center gap-2 px-5 pt-1 pb-4">
		<div class="max-w-full overflow-x-auto">
			<Tabs
				label="Result"
				name="result"
				options={[
					{ value: '', label: 'Sent' },
					{ value: 'failed', label: `Failed ${number(count('failed'))}` },
					{ value: 'published', label: `Delivered ${number(count('published'))}` },
					{ value: 'publishing', label: `Waiting ${number(count('publishing'))}` },
					{ value: 'scheduled', label: `Scheduled ${number(count('scheduled'))}` }
				]}
			/>
		</div>
		<Select
			class="ms-auto"
			label="Network"
			hideLabel
			value={data.query.network}
			onchange={(event) => chooseNetwork(event.currentTarget.value)}
			options={[
				{ value: '', label: 'Every network' },
				...networks.map((network) => ({ value: network, label: networkName(network) }))
			]}
		/>
	</div>
	{#if data.deliveries.length}
		<Table
			label="Deliveries"
			columns={[
				{ label: 'Channel' },
				{ label: 'Result' },
				{ label: 'Customer' },
				{ label: 'When' },
				{ label: 'Open', hidden: true }
			]}
		>
			{#each data.deliveries as row (row.id)}
				<tr class="align-top">
					<td>
						<Network network={row.platform} />
						<span class="block max-w-52 truncate text-[0.8rem] text-ink-3">
							{row.account_username || 'Channel removed'}
						</span>
					</td>
					<td class="min-w-64">
						<ResultBadge status={row.status} />
						{#if row.status !== 'published' && row.error_message}
							<p class="mt-1.5 max-w-md text-[0.8rem] text-ink-2">{row.error_message}</p>
							{#if row.error_retry_at && row.status === 'publishing'}
								<p class="mt-0.5 text-[0.8rem] text-ink-3">
									Checked again {ago(row.error_retry_at)}
								</p>
							{/if}
						{/if}
					</td>
					<td>
						{#if row.user_id}
							<a
								href="/customers/{row.user_id}"
								class="block max-w-56 truncate font-medium hover:underline"
							>
								{row.email}
							</a>
						{:else}
							<span class="text-ink-3">Account deleted</span>
						{/if}
						<span class="block max-w-56 truncate text-[0.8rem] text-ink-3">{row.workspace}</span>
					</td>
					<td class="whitespace-nowrap text-ink-2">{clock.moment(row.at)}</td>
					<td class="text-end">
						{#if row.external_url?.startsWith('https://')}
							<a
								href={row.external_url}
								target="_blank"
								rel="noreferrer"
								class="inline-flex rounded-md p-1.5 text-ink-3 hover:bg-sunken hover:text-ink"
								aria-label="Open the post at the network"
							>
								<ExternalLink class="size-4" />
							</a>
						{/if}
					</td>
				</tr>
			{/each}
		</Table>
		<Pages total={data.total} size={data.size} current={data.query.page} />
	{:else}
		<Empty title="No post here" note="Choose a longer period or another result." />
	{/if}
</Panel>
