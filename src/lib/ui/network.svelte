<script lang="ts">
	import Globe from '@lucide/svelte/icons/globe';
	import Store from '@lucide/svelte/icons/store';
	import { networkMark, networkName } from '#lib/networks.ts';

	let { network, name = true }: { network: string; name?: boolean } = $props();
	const mark = $derived(networkMark(network));
	// Google Business has no one-colour mark of its own.
	const Plain = $derived(network === 'googlebusiness' ? Store : Globe);
</script>

<span class="inline-flex min-w-0 items-center gap-2 align-middle">
	{#if mark}
		<span
			class="size-4 shrink-0 bg-current"
			style="mask: url({mark}) center / contain no-repeat"
			role={name ? undefined : 'img'}
			aria-label={name ? undefined : networkName(network)}
		></span>
	{:else}
		<Plain class="size-4 shrink-0" aria-label={name ? undefined : networkName(network)} />
	{/if}
	{#if name}<span class="truncate">{networkName(network)}</span>{/if}
</span>
