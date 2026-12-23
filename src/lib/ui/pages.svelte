<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { address } from '#lib/address.ts';
	import { number } from '#lib/format.ts';
	import { pageList, SIZES, USUAL_SIZE } from '#lib/page-list.ts';
	import Select from './select.svelte';

	/**
	 * The foot of a list. It changes the address, so a page can be shared and the back button works;
	 * with `onpick` it only tells its owner, for short lists that are already here.
	 */
	let {
		total,
		size,
		current,
		name = 'page',
		small = false,
		onpick
	}: {
		total: number;
		size: number;
		current: number;
		name?: string;
		/** For a list inside a narrow panel: no page numbers and no choice of length. */
		small?: boolean;
		onpick?: (page: number) => void;
	} = $props();

	const last = $derived(Math.max(1, Math.ceil(total / size)));
	const from = $derived(total ? (current - 1) * size + 1 : 0);
	const to = $derived(Math.min(current * size, total));
	const link = (target: number) => address(page.url, { [name]: target === 1 ? null : target });
	const cell =
		'inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[0.8rem] font-medium tabular-nums transition-colors';
</script>

{#snippet go(target: number, label: string, off: boolean, back: boolean)}
	{#if off}
		<span class="{cell} text-ink-3/50" aria-hidden="true">
			{#if back}<ChevronLeft class="size-4" />{:else}<ChevronRight class="size-4" />{/if}
		</span>
	{:else if onpick}
		<button
			type="button"
			class="{cell} text-ink-2 hover:bg-sunken hover:text-ink"
			aria-label={label}
			onclick={() => onpick(target)}
		>
			{#if back}<ChevronLeft class="size-4" />{:else}<ChevronRight class="size-4" />{/if}
		</button>
	{:else}
		<a
			href={link(target)}
			data-sveltekit-reset={small ? 'false' : undefined}
			class="{cell} text-ink-2 hover:bg-sunken hover:text-ink"
			aria-label={label}
		>
			{#if back}<ChevronLeft class="size-4" />{:else}<ChevronRight class="size-4" />{/if}
		</a>
	{/if}
{/snippet}

{#if !small || last > 1}
	<nav
		aria-label="Pages"
		class="mt-auto flex items-center justify-between gap-3 border-t border-line px-5 text-[0.8rem] text-ink-3 {small
			? 'py-2'
			: 'py-2.5'}"
	>
		<span class="flex items-center gap-4">
			<span class="tabular-nums">
				<span class="font-medium text-ink-2">
					{from === to ? number(to) : `${number(from)}–${number(to)}`}
				</span>
				of {number(total)}
			</span>
			{#if !small && total > SIZES[0]}
				<span class="flex items-center gap-2 max-sm:hidden">
					Rows
					<Select
						label="Rows on a page"
						hideLabel
						small
						value={String(size)}
						options={SIZES.map((value) => ({ value: String(value), label: String(value) }))}
						onpick={(value) =>
							goto(
								address(page.url, {
									[name]: null,
									size: Number(value) === USUAL_SIZE ? null : value
								}),
								{ reset: false }
							)
						}
					/>
				</span>
			{/if}
		</span>
		{#if last > 1}
			<span class="flex items-center gap-0.5">
				{@render go(current - 1, 'Previous page', current <= 1, true)}
				{#if small}
					<span class="px-1 tabular-nums">{number(current)} / {number(last)}</span>
				{:else}
					<span class="px-2 tabular-nums sm:hidden">{number(current)} / {number(last)}</span>
					<span class="flex items-center gap-0.5 max-sm:hidden">
						{#each pageList(current, last) as target, index (target || -index)}
							{#if target === 0}
								<span class="{cell} text-ink-3">…</span>
							{:else}
								<a
									href={link(target)}
									aria-label="Page {number(target)}"
									aria-current={target === current ? 'page' : undefined}
									class="{cell} {target === current
										? 'bg-brand text-brand-ink'
										: 'text-ink-2 hover:bg-sunken hover:text-ink'}"
								>
									{number(target)}
								</a>
							{/if}
						{/each}
					</span>
				{/if}
				{@render go(current + 1, 'Next page', current >= last, false)}
			</span>
		{/if}
	</nav>
{/if}
