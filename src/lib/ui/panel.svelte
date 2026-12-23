<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		note,
		more,
		actions,
		flush = false,
		class: extra = '',
		id,
		children
	}: {
		title?: string;
		note?: string;
		/** Where the whole list is. */
		more?: string;
		actions?: Snippet;
		/** Lets a table reach the panel's edges. */
		flush?: boolean;
		class?: string;
		id?: string;
		children: Snippet;
	} = $props();
</script>

<section
	{id}
	class="flex min-w-0 flex-col overflow-clip rounded-2xl border border-line bg-panel {extra}"
>
	{#if title}
		<header class="flex items-start gap-3 px-5 pt-[1.125rem]">
			<div class="min-w-0 flex-1">
				<h2 class="text-[0.95rem] leading-6">{title}</h2>
				{#if note}<p class="text-[0.8rem] text-ink-3">{note}</p>{/if}
			</div>
			{#if more}
				<a
					href={more}
					class="-me-2 rounded-md px-2 text-[0.8rem] leading-6 font-medium text-brand-text hover:bg-brand-wash"
					aria-label="See all: {title}"
				>
					See all
				</a>
			{/if}
			{#if actions}<div class="-my-1.5">{@render actions()}</div>{/if}
		</header>
	{/if}
	<div
		class="flex flex-1 flex-col {flush
			? title
				? 'pt-3.5'
				: ''
			: title
				? 'px-5 pt-4 pb-5'
				: 'px-5 pt-[1.125rem] pb-5'}"
	>
		{@render children()}
	</div>
</section>
