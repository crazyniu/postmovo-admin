<script lang="ts">
	/** The shape of a period in a small space: columns without an axis, failures in red on top. */
	let { delivered, failed, label }: { delivered: number[]; failed: number[]; label: string } =
		$props();

	const MOST = 30;
	/** Long periods stand together in groups of days, so a column never gets thinner than a hair. */
	const grouped = $derived.by(() => {
		const size = Math.ceil(delivered.length / MOST);
		const columns = [];
		for (let end = delivered.length; end > 0; end -= size) {
			const sum = (values: number[]) =>
				values.slice(Math.max(0, end - size), end).reduce((all, value) => all + value, 0);
			columns.unshift({ good: sum(delivered), bad: sum(failed) });
		}
		return columns;
	});
	const highest = $derived(Math.max(1, ...grouped.map((column) => column.good + column.bad)));
</script>

<div class="flex h-10 items-end gap-[2px]" role="img" aria-label={label}>
	{#each grouped as column, index (index)}
		{const all = $derived(column.good + column.bad)}
		<span
			class="flex min-w-0 flex-1 flex-col-reverse gap-px overflow-hidden rounded-[2px]"
			style="height: {all ? Math.max(14, (all / highest) * 100) : 6}%"
		>
			{#if all === 0}
				<span class="flex-1 bg-line"></span>
			{/if}
			{#if column.good}
				<span class="bg-[var(--chart-1)]" style="flex: {column.good}"></span>
			{/if}
			{#if column.bad}
				<span class="min-h-1 bg-[var(--chart-bad)]" style="flex: {column.bad}"></span>
			{/if}
		</span>
	{/each}
</div>
