<script lang="ts">
	import { Dialog } from 'bits-ui';
	import X from '@lucide/svelte/icons/x';
	import type { Snippet } from 'svelte';

	let {
		open = $bindable(false),
		title,
		note,
		children
	}: { open?: boolean; title: string; note?: string; children: Snippet } = $props();
</script>

<Dialog.Root bind:open>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-40 bg-night/60" />
		<Dialog.Content
			class="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-line bg-panel p-6 outline-none"
		>
			<Dialog.Title class="pe-8 font-display text-lg font-semibold">{title}</Dialog.Title>
			{#if note}
				<Dialog.Description class="mt-1 text-ink-2">{note}</Dialog.Description>
			{/if}
			<Dialog.Close
				class="absolute end-4 top-4 rounded-md p-1.5 text-ink-3 hover:bg-sunken hover:text-ink"
				aria-label="Close"
			>
				<X class="size-4" />
			</Dialog.Close>
			<div class="mt-5">{@render children()}</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
