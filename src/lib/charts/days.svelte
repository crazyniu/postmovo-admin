<script lang="ts">
	import { dayLabel, number } from '#lib/format.ts';
	import { labelledDays, ticksFor } from './scale.ts';

	/** One value or stack for each day: columns for things that happen, an area for one series. */
	let {
		kind,
		label,
		days,
		series
	}: {
		kind: 'columns' | 'area';
		label: string;
		days: string[];
		series: { name: string; color: string; values: number[] }[];
	} = $props();

	const HEIGHT = 224;
	const LEFT = 34;
	const BOTTOM = 24;
	const TOP = 8;
	let width = $state(640);
	let hovered = $state<number | null>(null);

	const totals = $derived(
		days.map((_, day) => series.reduce((sum, line) => sum + line.values[day]!, 0))
	);
	const ticks = $derived(ticksFor(Math.max(...totals)));
	const plot = $derived(Math.max(width - LEFT, 40));
	const band = $derived(plot / days.length);
	const thick = $derived(Math.max(2, Math.min(24, band - Math.min(6, band * 0.3))));
	const y = $derived(
		(value: number) => HEIGHT - BOTTOM - (value / ticks.at(-1)!) * (HEIGHT - BOTTOM - TOP)
	);
	const centre = $derived((day: number) => LEFT + band * (day + 0.5));
	const labelled = $derived(labelledDays(days.length, plot));

	/** The parts of one column from the baseline up, with a gap of the panel's colour between them. */
	function parts(day: number) {
		let from = 0;
		return series.flatMap((line) => {
			const value = line.values[day]!;
			if (value === 0) return [];
			const part = { color: line.color, bottom: y(from), top: y(from + value), last: false };
			from += value;
			return [part];
		});
	}
	function column(
		day: number,
		part: { bottom: number; top: number },
		first: boolean,
		last: boolean
	) {
		const left = centre(day) - thick / 2;
		const bottom = part.bottom - (first ? 0 : 2);
		const top = Math.min(part.top, bottom - 1.5);
		const round = last ? Math.min(4, thick / 2, bottom - top) : 0;
		return `M${left} ${bottom}V${top + round}q0-${round} ${round}-${round}h${thick - 2 * round}q${round} 0 ${round} ${round}V${bottom}z`;
	}
	const line = $derived(
		totals
			.map((value, day) => `${day ? 'L' : 'M'}${centre(day).toFixed(1)} ${y(value).toFixed(1)}`)
			.join('')
	);

	function point(event: PointerEvent & { currentTarget: SVGSVGElement }) {
		const x = event.clientX - event.currentTarget.getBoundingClientRect().left - LEFT;
		hovered = Math.min(days.length - 1, Math.max(0, Math.floor(x / band)));
	}
	function step(event: KeyboardEvent) {
		const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (!move) return;
		event.preventDefault();
		hovered = Math.min(days.length - 1, Math.max(0, (hovered ?? days.length) + move));
	}
</script>

<div class="relative" bind:clientWidth={width}>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<svg
		{width}
		height={HEIGHT}
		class="block touch-pan-y"
		role="img"
		tabindex="0"
		aria-label="{label}, {dayLabel(days[0]!)} to {dayLabel(
			days.at(-1)!
		)}. Use the arrow keys to read each day."
		onpointermove={point}
		onpointerleave={() => (hovered = null)}
		onkeydown={step}
		onblur={() => (hovered = null)}
	>
		{#each ticks as tick (tick)}
			<line x1={LEFT} x2={width} y1={y(tick)} y2={y(tick)} stroke="var(--grid)" />
			<text
				x={LEFT - 8}
				y={y(tick)}
				dy="0.32em"
				text-anchor="end"
				class="fill-ink-3 text-[11px] tabular-nums"
			>
				{number(tick)}
			</text>
		{/each}
		{#if hovered !== null && kind === 'columns'}
			<rect
				x={LEFT + band * hovered}
				y={TOP}
				width={band}
				height={HEIGHT - BOTTOM - TOP}
				fill="var(--sunken)"
			/>
		{/if}
		{#if kind === 'columns'}
			{#each days as day, index (day)}
				{const stack = $derived(parts(index))}
				{#each stack as part, order (order)}
					<path
						d={column(index, part, order === 0, order === stack.length - 1)}
						fill={part.color}
					/>
				{/each}
			{/each}
		{:else}
			<path d="{line}V{y(0)}H{centre(0)}z" fill={series[0]!.color} opacity="0.12" />
			<path
				d={line}
				fill="none"
				stroke={series[0]!.color}
				stroke-width="2"
				stroke-linejoin="round"
				stroke-linecap="round"
			/>
			{#if hovered !== null}
				<line
					x1={centre(hovered)}
					x2={centre(hovered)}
					y1={TOP}
					y2={y(0)}
					stroke="var(--line-strong)"
				/>
			{/if}
			{const dot = $derived(hovered ?? days.length - 1)}
			<circle
				cx={centre(dot)}
				cy={y(totals[dot]!)}
				r="4.5"
				fill={series[0]!.color}
				stroke="var(--panel)"
				stroke-width="2"
			/>
		{/if}
		{#each days as day, index (day)}
			{#if labelled.has(index)}
				<text
					x={index === days.length - 1 && band < 40 ? width : centre(index)}
					y={HEIGHT - 5}
					text-anchor={index === days.length - 1 && band < 40 ? 'end' : 'middle'}
					class="fill-ink-3 text-[11px]"
				>
					{dayLabel(day)}
				</text>
			{/if}
		{/each}
	</svg>
	{#if hovered !== null}
		{const right = $derived(centre(hovered) > width / 2)}
		<div
			class="pointer-events-none absolute top-1 z-10 min-w-36 rounded-lg border border-line bg-panel px-3 py-2 shadow-[0_6px_20px_rgb(27_20_48/0.14)]"
			style={
				right
					? `right: ${width - centre(hovered) + band / 2 + 6}px`
					: `left: ${centre(hovered) + band / 2 + 6}px`
			}
			role="status"
		>
			<p class="text-xs text-ink-3">{dayLabel(days[hovered]!)}</p>
			{#each series as entry (entry.name)}
				<p class="mt-1 flex items-center gap-2">
					<span class="size-2.5 rounded-[3px]" style="background: {entry.color}"></span>
					<span class="flex-1 text-ink-2">{entry.name}</span>
					<span class="font-semibold tabular-nums">{number(entry.values[hovered]!)}</span>
				</p>
			{/each}
		</div>
	{/if}
</div>
