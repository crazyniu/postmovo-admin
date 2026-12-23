<script lang="ts">
	import { page } from '$app/state';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Button from './button.svelte';
	import { number } from '#lib/format.ts';

	let { total, size, current }: { total: number; size: number; current: number } = $props();
	const last = $derived(Math.max(1, Math.ceil(total / size)));
	function address(target: number): string {
		const query = new URLSearchParams(page.url.search);
		if (target === 1) query.delete('page');
		else query.set('page', String(target));
		return query.size ? `?${query}` : page.url.pathname;
	}
</script>

{#if last > 1}
	<nav
		aria-label="Pages"
		class="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-ink-2"
	>
		<span>
			{number((current - 1) * size + 1)} to {number(Math.min(current * size, total))} of
			{number(total)}
		</span>
		<span class="flex gap-2">
			{#if current > 1}
				<Button size="icon" href={address(current - 1)} aria-label="Previous page">
					<ChevronLeft class="size-4" />
				</Button>
			{/if}
			{#if current < last}
				<Button size="icon" href={address(current + 1)} aria-label="Next page">
					<ChevronRight class="size-4" />
				</Button>
			{/if}
		</span>
	</nav>
{/if}
