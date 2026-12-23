<script lang="ts">
	import type { Snippet } from 'svelte';

	/** A table that scrolls sideways inside its panel when the screen is narrow. */
	let {
		label,
		columns,
		children
	}: {
		label: string;
		columns: { label: string; end?: boolean; hidden?: boolean }[];
		children: Snippet;
	} = $props();
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="relative overflow-x-auto" tabindex="0" role="region" aria-label={label}>
	<table
		class="w-full border-collapse text-start [&_td]:px-3 [&_td]:py-2.5 [&_td:first-child]:ps-5 [&_td:last-child]:pe-5 [&_th:first-child]:ps-5 [&_th:last-child]:pe-5 [&_tbody_tr]:border-t [&_tbody_tr]:border-line [&_tbody_tr:hover]:bg-sunken/60"
	>
		<thead>
			<tr>
				{#each columns as column (column.label)}
					<th
						class="px-3 pb-2.5 text-[0.8rem] font-medium whitespace-nowrap text-ink-3 {column.end
							? 'text-end'
							: 'text-start'}"
					>
						{#if column.hidden}<span class="sr-only">{column.label}</span>{:else}{column.label}{/if}
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{@render children()}
		</tbody>
	</table>
</div>
