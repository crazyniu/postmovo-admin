<script lang="ts">
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import Table from '@lucide/svelte/icons/table-2';
	import type { Snippet } from 'svelte';
	import { dayLabel, number } from '#lib/format.ts';
	import Panel from '#lib/ui/panel.svelte';

	/** A panel with a chart over days, and the same numbers as a table. */
	let {
		title,
		figure,
		note,
		days,
		series,
		class: extra = '',
		children
	}: {
		title: string;
		figure: string;
		note?: string;
		days: string[];
		series: { name: string; color: string; values: number[] }[];
		class?: string;
		children: Snippet;
	} = $props();
	let table = $state(false);
</script>

<Panel class={extra}>
	<div class="flex items-start gap-3">
		<div class="min-w-0 flex-1">
			<h2 class="text-[0.95rem]">{title}</h2>
			<p class="mt-1 flex flex-wrap items-baseline gap-x-2.5">
				<span class="font-display text-2xl font-semibold tracking-tight">{figure}</span>
				{#if note}<span class="text-ink-3">{note}</span>{/if}
			</p>
		</div>
		{#if series.length > 1}
			<ul class="flex flex-wrap justify-end gap-x-4 gap-y-1 pt-1.5 text-ink-2">
				{#each series as line (line.name)}
					<li class="flex items-center gap-1.5">
						<span class="size-2.5 rounded-[3px]" style="background: {line.color}"></span>
						{line.name}
					</li>
				{/each}
			</ul>
		{/if}
		<button
			type="button"
			class="-me-1.5 rounded-md p-1.5 text-ink-3 hover:bg-sunken hover:text-ink"
			aria-pressed={table}
			aria-label={table ? 'Show as a chart' : 'Show as a table'}
			title={table ? 'Show as a chart' : 'Show as a table'}
			onclick={() => (table = !table)}
		>
			{#if table}<ChartColumn class="size-4" />{:else}<Table class="size-4" />{/if}
		</button>
	</div>
	<div class="mt-4 h-56">
		{#if table}
			<div class="h-full overflow-y-auto">
				<table class="w-full tabular-nums">
					<thead class="sticky top-0 bg-panel text-start text-ink-3">
						<tr>
							<th class="py-1.5 text-start font-medium">Day</th>
							{#each series as line (line.name)}
								<th class="py-1.5 text-end font-medium">{line.name}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each days.toReversed() as day, index (day)}
							<tr class="border-t border-line">
								<td class="py-1.5">{dayLabel(day)}</td>
								{#each series as line (line.name)}
									<td class="py-1.5 text-end">{number(line.values[days.length - 1 - index]!)}</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			{@render children()}
		{/if}
	</div>
</Panel>
