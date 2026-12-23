<script lang="ts">
	import type { Snippet } from 'svelte';
	import { number } from '#lib/format.ts';

	/** Amounts next to each other, the largest first. */
	let { rows, name }: { rows: { key: string; value: number }[]; name: Snippet<[string]> } =
		$props();
	const highest = $derived(Math.max(1, ...rows.map((row) => row.value)));
</script>

<ul class="space-y-2.5">
	{#each rows as row (row.key)}
		<li class="grid grid-cols-[8.5rem_1fr] items-center gap-3">
			{@render name(row.key)}
			<span class="flex items-center gap-2">
				<span
					class="h-3.5 min-w-[3px] rounded-e-[4px] bg-[var(--chart-1)]"
					style="width: calc({(row.value / highest) * 100}% - {(row.value / highest) * 2.75}rem)"
				></span>
				<span class="font-medium tabular-nums">{number(row.value)}</span>
			</span>
		</li>
	{/each}
</ul>
