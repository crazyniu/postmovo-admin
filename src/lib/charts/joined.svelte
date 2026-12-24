<script lang="ts">
	import { number } from '#lib/format.ts';

	interface Row {
		key: string;
		name: string;
		customers: number;
		paying: number;
		href?: string;
	}
	/** Where people came in, and how many of them pay. */
	let { rows }: { rows: Row[] } = $props();
	const highest = $derived(Math.max(1, ...rows.map((row) => row.customers)));
</script>

<ul class="space-y-3">
	{#each rows as row (row.key)}
		<li>
			<svelte:element
				this={row.href ? 'a' : 'div'}
				href={row.href}
				class="group flex items-baseline gap-3"
			>
				<span class="min-w-0 flex-1 truncate {row.href ? 'group-hover:underline' : ''}">
					{row.name}
				</span>
				{#if row.paying}
					<span class="shrink-0 text-[0.8rem] text-ink-3">{number(row.paying)} paying</span>
				{/if}
				<span class="min-w-6 text-end font-medium tabular-nums">{number(row.customers)}</span>
			</svelte:element>
			<span class="mt-1.5 block h-1.5 rounded-full bg-sunken" aria-hidden="true">
				{#if row.customers}
					<span
						class="block h-full min-w-1.5 rounded-full bg-[var(--chart-1)]"
						style="width: {(row.customers / highest) * 100}%"
					></span>
				{/if}
			</span>
		</li>
	{/each}
</ul>
