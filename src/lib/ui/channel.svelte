<script lang="ts">
	import Network from './network.svelte';

	/** A channel or a post of one: the network's mark and two lines. */
	let {
		network,
		title,
		note,
		off = false
	}: { network: string; title: string; note: string; off?: boolean } = $props();
</script>

<span class="flex min-w-0 flex-1 items-center gap-3">
	<span
		class="grid size-8 shrink-0 place-items-center rounded-full bg-sunken {off ? 'text-ink-3' : ''}"
	>
		<Network {network} name={false} />
	</span>
	<span class="min-w-0 flex-1">
		<span class="block truncate font-medium {off ? 'text-ink-3' : ''}">{title}</span>
		<span class="block truncate text-[0.8rem] text-ink-3">{note}</span>
	</span>
</span>
