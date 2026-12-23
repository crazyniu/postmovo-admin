<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		note,
		lead,
		children
	}: { title: string; note?: string; lead?: Snippet; children?: Snippet } = $props();
</script>

<svelte:head>
	<title>{title} | PostMovo Admin</title>
</svelte:head>

<header class="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
	{@render lead?.()}
	<div class="min-w-0 flex-1 basis-60">
		<h1 class="truncate text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
		{#if note}<p class="mt-0.5 truncate text-ink-2">{note}</p>{/if}
	</div>
	{#if children}<div class="flex flex-wrap items-center gap-2">{@render children()}</div>{/if}
</header>
