<script lang="ts">
	import type { Snippet } from 'svelte';
	import { number } from '#lib/format.ts';

	/** Amounts next to each other, the largest first. */
	let { rows, name }: { rows: { key: string; value: number }[]; name: Snippet<[string]> } =
		$props();
	const highest = $derived(Math.max(1, ...rows.map((row) => row.value)));
</script>

<ul class="space-y-3.5">
	{#each rows as row (row.key)}
		<li>
			<span class="flex items-center justify-between gap-3">
				{@render name(row.key)}
				<span class="font-medium tabular-nums">{number(row.value)}</span>
			</span>
			<span class="mt-1.5 block h-1.5 rounded-full bg-sunken" aria-hidden="true">
				<span
					class="block h-full min-w-1.5 rounded-full bg-[var(--chart-1)]"
					style="width: {(row.value / highest) * 100}%"
				></span>
			</span>
		</li>
	{/each}
</ul>
