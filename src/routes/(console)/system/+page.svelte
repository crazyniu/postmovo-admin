<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { ago, bytes, number, words } from '#lib/format.ts';
	import Chart from '#lib/charts/chart.svelte';
	import Days from '#lib/charts/days.svelte';
	import Button from '#lib/ui/button.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Paged from '#lib/ui/paged.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Table from '#lib/ui/table.svelte';

	let { data } = $props();
	let checking = $state(false);
	async function check() {
		checking = true;
		await refreshAll();
		checking = false;
	}
	const sum = (key: 'waiting' | 'late' | 'running' | 'done' | 'failed') =>
		data.queue.reduce((all, row) => all + row[key], 0);
	const late = $derived(sum('late'));
	const jobs = $derived([
		{ name: 'Done or waiting', color: 'var(--chart-1)', values: data.done },
		{ name: 'Failed', color: 'var(--chart-bad)', values: data.failed }
	]);
</script>

<Head title="System">
	<Button busy={checking} onclick={check}><RefreshCw class="size-4" />Check now</Button>
</Head>

<div
	class="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-5"
>
	{#each data.watched as site (site.address)}
		{const up = $derived(site.status >= 200 && site.status < 400)}
		<div class="bg-panel px-4 py-5 sm:px-5">
			<p class="flex items-center gap-2 font-medium">
				{#if up}
					<CircleCheck class="size-4.5 shrink-0 text-good" />
				{:else}
					<CircleAlert class="size-4.5 shrink-0 text-bad" />
				{/if}{site.name}
			</p>
			<p class="mt-1.5 text-[0.8rem] {up ? 'text-ink-3' : 'text-bad'}">
				{up
					? `Answers in ${number(site.milliseconds)} ms`
					: site.status
						? `Answers with error ${site.status}`
						: 'Does not answer'}
			</p>
		</div>
	{/each}
	<div class="bg-panel px-4 py-5 sm:px-5">
		<p class="flex items-center gap-2 font-medium">
			{#if late}
				<CircleAlert class="size-4.5 shrink-0 text-bad" />
			{:else}
				<CircleCheck class="size-4.5 shrink-0 text-good" />
			{/if}Background jobs
		</p>
		<p class="mt-1.5 text-[0.8rem] {late ? 'text-bad' : 'text-ink-3'}">
			{late
				? `${number(late)} late by more than 10 minutes`
				: `On time, ${number(sum('done'))} done today`}
		</p>
	</div>
	<div class="bg-panel px-4 py-5 sm:px-5 max-lg:last:col-span-full">
		<p class="flex items-center gap-2 font-medium">
			<CircleCheck class="size-4.5 shrink-0 text-good" />Database
		</p>
		<p class="mt-1.5 text-[0.8rem] text-ink-3">
			{bytes(data.database.bytes)}, version {data.database.version}
		</p>
	</div>
</div>

<Chart
	class="mt-5"
	title="Background jobs in the last 24 hours"
	figure={number([...data.done, ...data.failed].reduce((all, n) => all + n, 0))}
	first="Hour"
	days={data.hours}
	series={jobs}
>
	<Days label="Background jobs by hour" least={184} days={data.hours} series={jobs} />
</Chart>

<div class="mt-5 grid gap-5 xl:grid-cols-2">
	<Panel title="Jobs by kind" note="Done today, failed in the last 7 days" flush>
		<Paged rows={data.queue} size={8}>
			{#snippet children(rows)}
				<Table
					label="Jobs by kind"
					columns={[
						{ label: 'Job' },
						{ label: 'Waiting', end: true },
						{ label: 'Running', end: true, class: 'max-sm:hidden' },
						{ label: 'Done', end: true, class: 'max-sm:hidden' },
						{ label: 'Failed', end: true }
					]}
				>
					{#each rows as row (row.type)}
						<tr>
							<td class="font-medium sm:whitespace-nowrap">{row.name}</td>
							<td class="text-end tabular-nums {row.late ? 'font-medium text-bad' : ''}">
								{number(row.waiting)}
							</td>
							<td class="text-end tabular-nums max-sm:hidden">{number(row.running)}</td>
							<td class="text-end text-ink-2 tabular-nums max-sm:hidden">{number(row.done)}</td>
							<td
								class="text-end tabular-nums {row.failed ? 'font-medium text-bad' : 'text-ink-2'}"
							>
								{number(row.failed)}
							</td>
						</tr>
					{:else}
						<tr>
							<td colspan="5"><Empty title="No job yet" /></td>
						</tr>
					{/each}
				</Table>
			{/snippet}
		</Paged>
	</Panel>

	<Panel title="What went wrong" note="Failed jobs of the last 30 days" flush>
		{#if data.failures.length}
			<Paged rows={data.failures} size={6}>
				{#snippet children(rows)}
					<ul class="border-t border-line">
						{#each rows as row (row.type + row.reason)}
							<li class="border-t border-line px-5 py-3 first:border-t-0">
								<p class="flex items-baseline gap-2">
									<span class="flex-1 font-medium">{row.name}</span>
									<span class="text-[0.8rem] text-ink-3">
										{row.n === 1 ? 'Once' : `${number(row.n)} times, last`}
										{ago(row.last)}
									</span>
								</p>
								<p
									class="mt-0.5 line-clamp-2 text-[0.8rem] wrap-anywhere text-ink-2"
									title={row.reason}
								>
									{row.reason.includes(' ') ? row.reason : words(row.reason)}
								</p>
							</li>
						{/each}
					</ul>
				{/snippet}
			</Paged>
		{:else}
			<Empty good icon={CircleCheck} title="No job failed" />
		{/if}
	</Panel>
</div>
