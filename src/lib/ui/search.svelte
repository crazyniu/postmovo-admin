<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import { address } from '#lib/address.ts';

	/** Searches a list while someone types, through the address. */
	let { label, placeholder, value }: { label: string; placeholder: string; value: string } =
		$props();
	// The address follows the typing, not the other way round, except when it changes from outside.
	let text = $derived(value);
	let box: HTMLInputElement;
	let timer: ReturnType<typeof setTimeout>;

	function apply() {
		clearTimeout(timer);
		if (text.trim() === value) return;
		void goto(address(page.url, { search: text.trim(), page: null }), {
			replace: true,
			reset: false
		});
	}
	function typed() {
		clearTimeout(timer);
		timer = setTimeout(apply, 300);
	}
	/** "/" puts the cursor here, as in most lists. */
	function shortcut(event: KeyboardEvent) {
		if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
		if ((event.target as HTMLElement).closest('input, textarea, [role="dialog"]')) return;
		event.preventDefault();
		box.focus();
	}
</script>

<svelte:window onkeydown={shortcut} />

<div class="relative w-full sm:w-80">
	<Search class="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
	<input
		bind:this={box}
		bind:value={text}
		type="text"
		inputmode="search"
		enterkeyhint="search"
		autocomplete="off"
		aria-label={label}
		{placeholder}
		oninput={typed}
		onkeydown={(event) => {
			if (event.key === 'Enter') apply();
			if (event.key === 'Escape' && text) {
				text = '';
				apply();
			}
		}}
		class="h-9 w-full rounded-lg border border-line-strong bg-panel ps-9 pe-9 text-sm outline-none transition-colors placeholder:text-ink-3 focus:border-brand focus:ring-3 focus:ring-brand/15"
	/>
	{#if text}
		<button
			type="button"
			class="absolute end-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-3 hover:bg-sunken hover:text-ink"
			aria-label="Clear the search"
			onclick={() => {
				text = '';
				apply();
				box.focus();
			}}
		>
			<X class="size-3.5" />
		</button>
	{:else}
		<kbd
			class="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 rounded border border-line px-1.5 font-sans text-[0.7rem] leading-[1.1rem] text-ink-3 max-sm:hidden"
		>
			/
		</kbd>
	{/if}
</div>
