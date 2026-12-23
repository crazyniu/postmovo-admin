<script lang="ts">
	import { networkName } from '#lib/networks.ts';
	import Network from './network.svelte';

	/** A few networks as marks beside each other, and how many more there are. */
	let { networks, most = 4 }: { networks: string[]; most?: number } = $props();
	const rest = $derived(networks.slice(most));
</script>

<span class="flex items-center gap-1.5 text-ink-2">
	{#each networks.slice(0, most) as network (network)}
		<span title={networkName(network)} class="flex"><Network {network} name={false} /></span>
	{/each}
	{#if rest.length}
		<span class="text-[0.8rem] text-ink-3 tabular-nums" title={rest.map(networkName).join(', ')}>
			+{rest.length}
		</span>
	{/if}
</span>
