<script lang="ts">
	import { number, percent, words } from '#lib/format.ts';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Network from '#lib/ui/network.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Period from '#lib/ui/period.svelte';
	import Table from '#lib/ui/table.svelte';

	let { data } = $props();
	const connected = $derived(data.networks.reduce((sum, row) => sum + row.connected, 0));
	const inUse = $derived(data.networks.filter((row) => row.connected > 0).length);
	const query = $derived(data.period === 30 ? '' : `&days=${data.period}`);
</script>

<Head title="Channels" note="{number(connected)} connected on {number(inUse)} networks">
	<Period />
</Head>

{#if data.broken.length}
	<Panel title="Have to be connected again" note="Only the customer can do this" flush class="mb-5">
		<Table
			label="Channels to connect again"
			columns={[{ label: 'Channel' }, { label: 'Problem' }, { label: 'Customer' }]}
		>
			{#each data.broken as row (row.id)}
				<tr class="align-top">
					<td>
						<Network network={row.platform} />
						<span class="block max-w-52 truncate text-[0.8rem] text-ink-3">
							{row.account_username}
						</span>
					</td>
					<td class="max-w-md text-ink-2">
						{row.problem.includes(' ') ? row.problem : words(row.problem)}
					</td>
					<td>
						{#if row.user_id}
							<a
								href="/customers/{row.user_id}"
								class="block max-w-56 truncate font-medium hover:underline"
							>
								{row.email}
							</a>
						{/if}
						<span class="block max-w-56 truncate text-[0.8rem] text-ink-3">{row.workspace}</span>
					</td>
				</tr>
			{/each}
		</Table>
	</Panel>
{/if}

<Panel title="Networks" flush>
	{#if data.networks.length}
		<Table
			label="Networks"
			columns={[
				{ label: 'Network' },
				{ label: 'Connected', end: true },
				{ label: 'Added', end: true },
				{ label: 'Workspaces', end: true },
				{ label: 'Delivered', end: true },
				{ label: 'Failed', end: true },
				{ label: 'Success' }
			]}
		>
			{#each data.networks as row (row.platform)}
				{const all = $derived(row.delivered + row.failed)}
				<tr>
					<td class="font-medium"><Network network={row.platform} /></td>
					<td class="text-end tabular-nums">{number(row.connected)}</td>
					<td class="text-end text-ink-2 tabular-nums">{number(row.added)}</td>
					<td class="text-end text-ink-2 tabular-nums">{number(row.customers)}</td>
					<td class="text-end tabular-nums">
						<a
							class="hover:underline"
							href="/deliveries?result=published&network={row.platform}{query}"
						>
							{number(row.delivered)}
						</a>
					</td>
					<td class="text-end tabular-nums">
						<a
							class="hover:underline {row.failed ? 'font-medium text-bad' : ''}"
							href="/deliveries?result=failed&network={row.platform}{query}"
						>
							{number(row.failed)}
						</a>
					</td>
					<td class="w-44">
						{#if all}
							<span class="flex items-center gap-2.5">
								<span class="flex h-1.5 flex-1 gap-[2px]" aria-hidden="true">
									{#if row.delivered}
										<span
											class="rounded-full bg-[var(--chart-1)]"
											style="flex: {row.delivered}"
										></span>
									{/if}
									{#if row.failed}
										<span
											class="rounded-full bg-[var(--chart-bad)]"
											style="flex: {row.failed}"
										></span>
									{/if}
								</span>
								<span class="w-12 text-end tabular-nums">{percent(row.delivered, all)}</span>
							</span>
						{:else}
							<span class="text-ink-3">No posts</span>
						{/if}
					</td>
				</tr>
			{/each}
		</Table>
	{:else}
		<Empty title="No channel is connected yet" />
	{/if}
</Panel>
