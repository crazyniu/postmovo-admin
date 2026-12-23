<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		note,
		actions,
		flush = false,
		class: extra = '',
		children
	}: {
		title?: string;
		note?: string;
		actions?: Snippet;
		/** Lets a table reach the panel's edges. */
		flush?: boolean;
		class?: string;
		children: Snippet;
	} = $props();
</script>

<section class="min-w-0 rounded-2xl border border-line bg-panel {extra}">
	{#if title}
		<header class="flex items-start gap-3 px-5 pt-4">
			<div class="min-w-0 flex-1">
				<h2 class="text-[0.95rem]">{title}</h2>
				{#if note}<p class="text-[0.8rem] text-ink-3">{note}</p>{/if}
			</div>
			{#if actions}<div class="-my-1.5">{@render actions()}</div>{/if}
		</header>
	{/if}
	<div class={flush ? 'pt-3' : 'px-5 pt-4 pb-5'}>{@render children()}</div>
</section>
