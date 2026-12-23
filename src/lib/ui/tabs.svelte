<script lang="ts">
	import { page } from '$app/state';
	import { address } from '#lib/address.ts';
	import { number } from '#lib/format.ts';

	/** A row of links that change one search parameter. */
	let {
		label,
		name,
		options,
		fallback = ''
	}: {
		label: string;
		name: string;
		options: { value: string; label: string; count?: number; bad?: boolean }[];
		/** The value while the address names none. */
		fallback?: string;
	} = $props();

	/** On a narrow screen the row scrolls; the chosen one starts in sight. */
	function inSight(row: HTMLElement) {
		const chosen = row.querySelector<HTMLElement>('[aria-current]');
		if (chosen) row.scrollLeft = chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2;
	}
	const current = $derived(page.url.searchParams.get(name) ?? fallback);
</script>

<nav
	aria-label={label}
	{@attach inSight}
	class="relative flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-[0.65rem] bg-sunken p-[3px] [scrollbar-width:none]"
>
	{#each options as option (option.value)}
		{const chosen = $derived(option.value === current)}
		<a
			href={address(page.url, {
				[name]: option.value === fallback ? null : option.value,
				page: null
			})}
			aria-current={chosen ? 'true' : undefined}
			data-sveltekit-reset="false"
			data-sveltekit-replacestate
			class="flex h-[1.875rem] shrink-0 items-center gap-1.5 rounded-lg px-3 text-[0.82rem] font-medium whitespace-nowrap transition-colors {chosen
				? 'bg-raised text-ink shadow-[0_1px_2px_rgb(27_20_48/0.14)]'
				: 'text-ink-2 hover:text-ink'}"
		>
			{option.label}
			{#if option.count !== undefined}
				<span class="tabular-nums {option.bad && option.count ? 'text-bad' : 'text-ink-3'}">
					{number(option.count)}
				</span>
			{/if}
		</a>
	{/each}
</nav>
