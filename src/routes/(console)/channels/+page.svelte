<script lang="ts">
	import { number, percent, words } from '#lib/format.ts';
	import { networkName } from '#lib/networks.ts';
	import Channel from '#lib/ui/channel.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Network from '#lib/ui/network.svelte';
	import Pages from '#lib/ui/pages.svelte';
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
	<Panel title="Must be reconnected" note="Only the customer can do this" flush class="mb-5">
		<Table
			label="Channels to connect again"
			columns={[
				{ label: 'Channel' },
				{ label: 'Problem', class: 'max-sm:hidden' },
				{ label: 'Customer' }
			]}
		>
			{#each data.broken as row (row.id)}
				<tr>
					<td class="sm:max-w-56 sm:min-w-40">
						<Channel
							network={row.platform}
							title={row.account_username || 'No name'}
							note={networkName(row.platform)}
						/>
					</td>
					<td class="max-w-md text-ink-2 max-sm:hidden">
						{row.problem.includes(' ') ? row.problem : words(row.problem)}
					</td>
					<td class="max-sm:w-full max-sm:max-w-0">
						{#if row.user_id}
							<a
								href="/customers/{row.user_id}"
								class="block max-w-64 truncate font-medium hover:underline"
							>
								{row.email}
							</a>
						{/if}
						<span class="block max-w-64 truncate text-[0.8rem] text-ink-3">{row.workspace}</span>
					</td>
				</tr>
			{/each}
		</Table>
		<Pages
			small
			name="again"
			total={data.brokenTotal}
			size={data.brokenSize}
			current={data.brokenPage}
		/>
	</Panel>
{/if}

<Panel title="Networks" flush>
	{#if data.networks.length}
		<Table
			label="Networks"
			columns={[
				{ label: 'Network' },
				{ label: 'Connected', end: true },
				{ label: 'New', end: true, class: 'max-lg:hidden' },
				{ label: 'Workspaces', end: true, class: 'max-lg:hidden' },
				{ label: 'Delivered', end: true, class: 'max-sm:hidden' },
				{ label: 'Failed', end: true, class: 'max-sm:hidden' },
				{ label: 'Success', class: 'max-sm:text-end! sm:ps-10!' }
			]}
		>
			{#each data.networks as row (row.platform)}
				{const all = $derived(row.delivered + row.failed)}
				<tr>
					<td class="font-medium"><Network network={row.platform} /></td>
					<td class="text-end tabular-nums">{number(row.connected)}</td>
					<td class="text-end text-ink-2 tabular-nums max-lg:hidden">{number(row.added)}</td>
					<td class="text-end text-ink-2 tabular-nums max-lg:hidden">{number(row.customers)}</td>
					<td class="text-end tabular-nums max-sm:hidden">
						<a
							class="hover:underline"
							href="/deliveries?result=published&network={row.platform}{query}"
						>
							{number(row.delivered)}
						</a>
					</td>
					<td class="text-end tabular-nums max-sm:hidden">
						<a
							class="hover:underline {row.failed ? 'font-medium text-bad' : ''}"
							href="/deliveries?result=failed&network={row.platform}{query}"
						>
							{number(row.failed)}
						</a>
					</td>
					<td class="max-sm:text-end sm:w-60 sm:ps-10!">
						{#if all}
							<span class="flex items-center justify-end gap-2.5">
								<span class="flex h-1.5 flex-1 gap-[2px] max-sm:hidden" aria-hidden="true">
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
