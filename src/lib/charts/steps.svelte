<script lang="ts">
	import { number, percent } from '#lib/format.ts';

	/** How far the people of the first step got. Every share is of that first step. */
	let { steps }: { steps: { name: string; value: number }[] } = $props();
	const all = $derived(steps[0]?.value ?? 0);
</script>

<ol class="space-y-3">
	{#each steps as step, index (step.name)}
		<li>
			<span class="flex items-baseline gap-3">
				<span class="min-w-0 flex-1 truncate">{step.name}</span>
				{#if index && all}
					<span class="shrink-0 text-[0.8rem] text-ink-3">{percent(step.value, all)}</span>
				{/if}
				<span class="min-w-6 text-end font-medium tabular-nums">{number(step.value)}</span>
			</span>
			<span class="mt-1.5 block h-1.5 rounded-full bg-sunken" aria-hidden="true">
				{#if step.value}
					<span
						class="block h-full min-w-1.5 rounded-full bg-[var(--chart-1)]"
						style="width: {(step.value / all) * 100}%"
					></span>
				{/if}
			</span>
		</li>
	{/each}
</ol>
