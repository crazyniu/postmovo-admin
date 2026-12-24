<script lang="ts" module>
	export interface Stat {
		label: string;
		value: string;
		href?: string;
		note?: string;
		/** How much the number went up or down. */
		change?: number;
		bad?: boolean;
	}
</script>

<script lang="ts">
	import ArrowDownRight from '@lucide/svelte/icons/arrow-down-right';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import { number } from '#lib/format.ts';

	/** The numbers a page is about, in one row: four or five of them. */
	let { stats, class: extra = '' }: { stats: Stat[]; class?: string } = $props();
	const five = $derived(stats.length === 5);
	const span = (index: number) =>
		five
			? `max-md:last:col-span-full xl:col-span-1 ${index < 3 ? 'md:col-span-2' : 'md:col-span-3'}`
			: '';
</script>

<div
	class="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line {five
		? 'md:grid-cols-6 xl:grid-cols-5'
		: 'lg:grid-cols-4'} {extra}"
>
	{#each stats as stat, index (stat.label)}
		<svelte:element
			this={stat.href ? 'a' : 'div'}
			href={stat.href}
			class="bg-panel px-4 py-[1.125rem] sm:px-5 {span(index)} {stat.href
				? 'transition-colors hover:bg-tint'
				: ''}"
		>
			<p class="text-ink-2">{stat.label}</p>
			<p
				class="mt-1 truncate font-display font-semibold tracking-[-0.03em] sm:text-[1.95rem] sm:leading-[1.3] {stat
					.value.length > 9
					? 'text-[1.3rem] leading-[1.6]'
					: 'text-[1.6rem] leading-[1.3]'} {stat.bad ? 'text-bad' : ''}"
			>
				{stat.value}
			</p>
			<p class="mt-1.5 flex min-h-5 flex-wrap items-center gap-x-1.5 text-[0.8rem] text-ink-3">
				{#if stat.change}
					<span
						class="inline-flex items-center font-medium tabular-nums {stat.change > 0
							? 'text-good'
							: 'text-bad'}"
					>
						{#if stat.change > 0}
							<ArrowUpRight class="size-3.5" />
						{:else}
							<ArrowDownRight class="size-3.5" />
						{/if}<span class="sr-only">{stat.change > 0 ? 'Up' : 'Down'}</span>
						{number(Math.abs(stat.change))}
					</span>
				{/if}
				{stat.note ?? ''}
			</p>
		</svelte:element>
	{/each}
</div>
