<script lang="ts">
	import { number, useClock } from '#lib/format.ts';

	/** One bar for every half hour of the last day: well, partly well, down, or not looked at. */
	let {
		name,
		slots
	}: {
		name: string;
		slots: { at: number; well: number; all: number; milliseconds: number }[];
	} = $props();
	const clock = useClock();
	let hovered = $state<number | null>(null);

	type Slot = (typeof slots)[number];
	const color = (slot: Slot) =>
		slot.all === 0
			? 'bg-line'
			: slot.well === slot.all
				? 'bg-[var(--chart-good)]'
				: slot.well === 0
					? 'bg-[var(--chart-bad)]'
					: 'bg-[var(--chart-3)]';
	const says = (slot: Slot) =>
		slot.all === 0
			? 'Not checked'
			: slot.well === slot.all
				? 'Well'
				: slot.well === 0
					? 'Down'
					: 'Partly down';
	function point(event: PointerEvent & { currentTarget: HTMLDivElement }) {
		const box = event.currentTarget.getBoundingClientRect();
		const share = (event.clientX - box.left) / box.width;
		hovered = Math.min(slots.length - 1, Math.max(0, Math.floor(share * slots.length)));
	}
	const troubled = $derived(slots.filter((slot) => slot.well < slot.all).length);
</script>

<div class="relative">
	<div
		class="flex h-8 gap-[2px]"
		role="img"
		aria-label="{name} in the last 24 hours: {troubled
			? `trouble in ${troubled} of 48 half hours`
			: 'no trouble'}"
		onpointermove={point}
		onpointerleave={() => (hovered = null)}
	>
		{#each slots as slot, index (slot.at)}
			<span
				class="flex-1 rounded-[2px] transition-opacity {color(slot)} {hovered !== null &&
				hovered !== index
					? 'opacity-55'
					: ''}"
			></span>
		{/each}
	</div>
	{#if hovered !== null}
		{const slot = $derived(slots[hovered]!)}
		{const share = $derived((hovered + 0.5) / slots.length)}
		<div
			class="pointer-events-none absolute bottom-full z-10 mb-2 rounded-xl border border-line bg-pop px-3 py-2 whitespace-nowrap shadow-pop"
			style={share > 0.5 ? `right: ${(1 - share) * 100}%` : `left: ${share * 100}%`}
			role="status"
		>
			<p class="text-xs text-ink-3">{clock.moment(slot.at)}</p>
			<p class="mt-1 flex items-center gap-2">
				<span class="size-2.5 rounded-[3px] {color(slot)}"></span>
				<span class="font-medium">{says(slot)}</span>
				{#if slot.milliseconds}
					<span class="text-ink-2 tabular-nums">{number(slot.milliseconds)} ms</span>
				{/if}
			</p>
		</div>
	{/if}
</div>
