<script lang="ts">
	/** Delivered and failed posts side by side, as long as their share of the longest row. */
	let { good, bad, longest }: { good: number; bad: number; longest: number } = $props();
</script>

<span class="block h-2 rounded-full bg-sunken" aria-hidden="true">
	<span
		class="flex h-full min-w-2 gap-[2px]"
		style="width: {((good + bad) / Math.max(longest, 1)) * 100}%"
	>
		{#if good}
			<span
				class="min-w-1 bg-[var(--chart-1)] first:rounded-s-full last:rounded-e-full"
				style="flex: {good}"
			></span>
		{/if}
		{#if bad}
			<span
				class="min-w-1 bg-[var(--chart-bad)] first:rounded-s-full last:rounded-e-full"
				style="flex: {bad}"
			></span>
		{/if}
	</span>
</span>
