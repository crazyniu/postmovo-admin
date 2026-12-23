<script lang="ts">
	import { navigating, page } from '$app/state';
	import type { Snippet } from 'svelte';

	export interface Column {
		label: string;
		/** Numbers stand at the end of their column. */
		end?: boolean;
		/** Only read out, for a column of buttons. */
		silent?: boolean;
		/** The same class the cells have, such as the width from which the column shows. */
		class?: string;
	}

	/** A table that scrolls sideways inside its panel when the screen is narrow. */
	let { label, columns, children }: { label: string; columns: Column[]; children: Snippet } =
		$props();
	const changing = $derived(navigating.to?.url.pathname === page.url.pathname);
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="relative overflow-x-auto" tabindex="0" role="region" aria-label={label}>
	<table class={{ changing }}>
		<thead>
			<tr>
				{#each columns as column (column.label)}
					<th scope="col" class="{column.end ? 'text-end' : 'text-start'} {column.class ?? ''}">
						{#if column.silent}<span class="sr-only">{column.label}</span>{:else}{column.label}{/if}
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{@render children()}
		</tbody>
	</table>
</div>

<style>
	table {
		width: 100%;
		border-collapse: collapse;
		text-align: start;
	}
	th {
		padding: 0.5rem 0.875rem;
		border-block: 1px solid var(--line);
		background: var(--tint);
		color: var(--ink-2);
		font-size: 0.78rem;
		font-weight: 500;
		white-space: nowrap;
	}
	table :global(td) {
		padding: 0.625rem 0.875rem;
	}
	th:first-child,
	table :global(td:first-child) {
		padding-inline-start: 1.25rem;
	}
	th:last-child,
	table :global(td:last-child) {
		padding-inline-end: 1.25rem;
	}
	@media (width < 80rem) {
		th:not(:first-child, :last-child),
		table :global(td:not(:first-child, :last-child)) {
			padding-inline: 0.5rem;
		}
		th:first-child,
		table :global(td:first-child) {
			padding-inline-end: 0.5rem;
		}
		th:last-child,
		table :global(td:last-child) {
			padding-inline-start: 0.5rem;
		}
	}
	/* The last column that shows keeps the panel's margin when the ones after it are hidden. */
	@media (width < 80rem) {
		table :global(:is(th, td):nth-last-child(1 of :not(.max-xl\:hidden))) {
			padding-inline-end: 1.25rem;
		}
	}
	@media (width < 64rem) {
		table :global(:is(th, td):nth-last-child(1 of :not(.max-xl\:hidden, .max-lg\:hidden))) {
			padding-inline-end: 1.25rem;
		}
	}
	@media (width < 48rem) {
		table
			:global(
				:is(th, td):nth-last-child(1 of :not(.max-xl\:hidden, .max-lg\:hidden, .max-md\:hidden))
			) {
			padding-inline-end: 1.25rem;
		}
	}
	@media (width < 40rem) {
		table
			:global(
				:is(th, td):nth-last-child(
					1 of :not(.max-xl\:hidden, .max-lg\:hidden, .max-md\:hidden, .max-sm\:hidden)
				)
			) {
			padding-inline-end: 1.25rem;
		}
	}
	table :global(tbody tr + tr) {
		border-top: 1px solid var(--line);
	}
	table :global(tbody tr) {
		transition: background-color 120ms;
	}
	table :global(tbody tr:hover) {
		background: var(--tint);
	}
	/* Another page of the same list is on its way. */
	tbody {
		transition: opacity 150ms 120ms;
	}
	.changing tbody {
		opacity: 0.45;
	}
</style>
