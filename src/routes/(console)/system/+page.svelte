<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { ago, bytes, jobName, number, words } from '#lib/format.ts';
	import Button from '#lib/ui/button.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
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
</script>

<Head title="System">
	<Button busy={checking} onclick={check}><RefreshCw class="size-4" />Check now</Button>
</Head>

<div
	class="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-5"
>
	{#each data.watched as site (site.address)}
		{const up = $derived(site.status >= 200 && site.status < 400)}
		<div class="bg-panel p-5">
			<p class="flex items-center gap-2 font-medium">
				{#if up}
					<CircleCheck class="size-4.5 text-good" />
				{:else}
					<CircleAlert class="size-4.5 text-bad" />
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
	<div class="bg-panel p-5">
		<p class="flex items-center gap-2 font-medium">
			{#if late}
				<CircleAlert class="size-4.5 text-bad" />
			{:else}
				<CircleCheck class="size-4.5 text-good" />
			{/if}Background jobs
		</p>
		<p class="mt-1.5 text-[0.8rem] {late ? 'text-bad' : 'text-ink-3'}">
			{late
				? `${number(late)} late by more than 10 minutes`
				: `On time, ${number(sum('done'))} done today`}
		</p>
	</div>
	<div class="bg-panel p-5 max-lg:last:col-span-full">
		<p class="flex items-center gap-2 font-medium">
			<CircleCheck class="size-4.5 text-good" />Database
		</p>
		<p class="mt-1.5 text-[0.8rem] text-ink-3">
			{bytes(data.database.bytes)}, version {data.database.version}
		</p>
	</div>
</div>

<div class="mt-5 grid items-start gap-5 xl:grid-cols-2">
	<Panel title="Background jobs" flush>
		<Table
			label="Background jobs"
			columns={[
				{ label: 'Job' },
				{ label: 'Waiting', end: true },
				{ label: 'Running', end: true },
				{ label: 'Done today', end: true },
				{ label: 'Failed in 7 days', end: true }
			]}
		>
			{#each data.queue as row (row.type)}
				<tr>
					<td class="font-medium whitespace-nowrap">{jobName(row.type)}</td>
					<td class="text-end tabular-nums {row.late ? 'font-medium text-bad' : ''}">
						{number(row.waiting)}
					</td>
					<td class="text-end tabular-nums">{number(row.running)}</td>
					<td class="text-end text-ink-2 tabular-nums">{number(row.done)}</td>
					<td class="text-end tabular-nums {row.failed ? 'font-medium text-bad' : 'text-ink-2'}">
						{number(row.failed)}
					</td>
				</tr>
			{/each}
		</Table>
	</Panel>

	<Panel title="What went wrong" note="Failed background jobs of the last 30 days" flush>
		{#if data.failures.length}
			<ul class="pb-2">
				{#each data.failures as row (row.type + row.reason)}
					<li class="border-t border-line px-5 py-3 first:border-t-0">
						<p class="flex items-baseline gap-2">
							<span class="flex-1 font-medium">{jobName(row.type)}</span>
							<span class="text-[0.8rem] text-ink-3">
								{row.n === 1 ? 'Once' : `${number(row.n)} times`}, last {ago(row.last)}
							</span>
						</p>
						<p class="mt-0.5 text-[0.8rem] wrap-anywhere text-ink-2">
							{row.reason.includes(' ') ? row.reason : words(row.reason)}
						</p>
					</li>
				{/each}
			</ul>
		{:else}
			<Empty title="No job failed" />
		{/if}
	</Panel>
</div>
