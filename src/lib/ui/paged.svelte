<script lang="ts" generics="Row">
	import type { Snippet } from 'svelte';
	import Pages from './pages.svelte';

	/** Turns the pages of a short list that is already here, inside its panel. */
	let { rows, size, children }: { rows: Row[]; size: number; children: Snippet<[Row[]]> } =
		$props();
	let wanted = $state(1);
	// The list can get shorter while a later page is open.
	const current = $derived(Math.min(wanted, Math.max(1, Math.ceil(rows.length / size))));
</script>

{@render children(rows.slice((current - 1) * size, current * size))}
<Pages small total={rows.length} {size} {current} onpick={(page) => (wanted = page)} />
