<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		note,
		lead,
		below,
		children
	}: {
		title: string;
		note?: string;
		lead?: Snippet;
		/** Stands where the note stands, when it is more than a sentence. */
		below?: Snippet;
		children?: Snippet;
	} = $props();
</script>

<svelte:head>
	<title>{title} | Admin</title>
</svelte:head>

<header class="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
	{@render lead?.()}
	<div class="min-w-0 flex-1 basis-60">
		<h1 class="truncate text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
		{#if note}<p class="mt-0.5 text-ink-2">{note}</p>{/if}
		{#if below}<div class="mt-1 text-ink-2">{@render below()}</div>{/if}
	</div>
	{#if children}<div class="flex flex-wrap items-center gap-2">{@render children()}</div>{/if}
</header>
