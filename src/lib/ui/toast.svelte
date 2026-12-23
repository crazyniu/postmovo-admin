<script lang="ts">
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import X from '@lucide/svelte/icons/x';
	import { fly } from 'svelte/transition';

	/** Says at the top of the screen what an action did. `of` is the answer it belongs to. */
	let { text, bad = false, of }: { text: string; bad?: boolean; of: unknown } = $props();
	let closed = $state.raw<unknown>(null);
	const shown = $derived(text !== '' && closed !== of);

	$effect(() => {
		if (!shown || bad) return;
		const answer = of;
		const timer = setTimeout(() => (closed = answer), 6000);
		return () => clearTimeout(timer);
	});
</script>

<div
	class="pointer-events-none fixed inset-x-0 top-4 z-[70] flex justify-center px-4"
	aria-live="polite"
>
	{#if shown}
		<div
			transition:fly={{ y: -16, duration: 180 }}
			role={bad ? 'alert' : 'status'}
			class="pointer-events-auto flex max-w-lg items-start gap-2.5 rounded-xl border border-line bg-pop py-3 ps-3.5 pe-2 font-medium shadow-pop"
		>
			{#if bad}
				<CircleAlert class="mt-px size-4.5 shrink-0 text-bad" />
			{:else}
				<CircleCheck class="mt-px size-4.5 shrink-0 text-good" />
			{/if}
			<span>{text}</span>
			<button
				type="button"
				class="-my-0.5 ms-1 rounded-md p-1 text-ink-3 hover:bg-sunken hover:text-ink"
				aria-label="Close"
				onclick={() => (closed = of)}
			>
				<X class="size-4" />
			</button>
		</div>
	{/if}
</div>
