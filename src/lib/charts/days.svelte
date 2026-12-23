<script lang="ts">
	import { number } from '#lib/format.ts';
	import { labelledDays, ticksFor } from './scale.ts';

	/**
	 * How much happened on each day or in each hour, as columns; or how a total grew, as an area
	 * under one line. It fills its panel, at least `least` high.
	 */
	let {
		label,
		days,
		least = 224,
		area = false,
		series
	}: {
		label: string;
		/** What stands under each value. */
		days: string[];
		least?: number;
		area?: boolean;
		series: { name: string; color: string; values: number[] }[];
	} = $props();

	const LEFT = 34;
	const BOTTOM = 24;
	const TOP = 8;
	/** Unknown until the page is measured; the chart stays hidden for that moment. */
	let measured = $state(0);
	const width = $derived(measured || 640);
	let room = $state(0);
	let hovered = $state<number | null>(null);
	const height = $derived(Math.max(room, least));

	const totals = $derived(
		days.map((_, day) => series.reduce((sum, line) => sum + line.values[day]!, 0))
	);
	const ticks = $derived(ticksFor(Math.max(...totals)));
	const plot = $derived(Math.max(width - LEFT, 40));
	const band = $derived(plot / days.length);
	const thick = $derived(Math.max(2, Math.min(24, band - Math.min(6, band * 0.3))));
	const y = $derived(
		(value: number) => height - BOTTOM - (value / ticks.at(-1)!) * (height - BOTTOM - TOP)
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
		area ? days.map((_, day) => `${centre(day)} ${y(series[0]!.values[day]!)}`).join('L') : ''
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

<div
	class="relative flex-1"
	style="min-height: {least}px"
	bind:clientWidth={measured}
	bind:clientHeight={room}
>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<svg
		{width}
		{height}
		class="absolute inset-0 touch-pan-y transition-opacity {measured ? '' : 'opacity-0'}"
		role="img"
		tabindex="0"
		aria-label="{label}, {days[0]} to {days.at(-1)}. Use the arrow keys to read each value."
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
		{#if area}
			<path
				d="M{centre(0)} {y(0)}L{line}L{centre(days.length - 1)} {y(0)}z"
				fill={series[0]!.color}
				opacity="0.1"
			/>
			<path
				d="M{line}"
				fill="none"
				stroke={series[0]!.color}
				stroke-width="2"
				stroke-linejoin="round"
			/>
			{const marked = $derived(hovered ?? days.length - 1)}
			{#if hovered !== null}
				<line
					x1={centre(marked)}
					x2={centre(marked)}
					y1={TOP}
					y2={y(0)}
					stroke="var(--line-strong)"
				/>
			{/if}
			<circle
				cx={centre(marked)}
				cy={y(series[0]!.values[marked]!)}
				r="4.5"
				fill={series[0]!.color}
				stroke="var(--panel)"
				stroke-width="2"
			/>
		{:else if hovered !== null}
			<rect
				x={LEFT + band * hovered}
				y={TOP}
				width={band}
				height={height - BOTTOM - TOP}
				rx="4"
				fill="var(--sunken)"
			/>
		{/if}
		{#each area ? [] : days as day, index (day)}
			{const stack = $derived(parts(index))}
			{#each stack as part, order (order)}
				<path d={column(index, part, order === 0, order === stack.length - 1)} fill={part.color} />
			{/each}
		{/each}
		{#each days as day, index (day)}
			{#if labelled.has(index)}
				<text
					x={index === days.length - 1 && band < 40 ? width : centre(index)}
					y={height - 5}
					text-anchor={index === days.length - 1 && band < 40 ? 'end' : 'middle'}
					class="fill-ink-3 text-[11px]"
				>
					{day}
				</text>
			{/if}
		{/each}
	</svg>
	{#if hovered !== null}
		{const right = $derived(centre(hovered) > width / 2)}
		<div
			class="pointer-events-none absolute top-1 z-10 min-w-36 rounded-xl border border-line bg-pop px-3 py-2 shadow-pop"
			style={
				right
					? `right: ${width - centre(hovered) + band / 2 + 6}px`
					: `left: ${centre(hovered) + band / 2 + 6}px`
			}
			role="status"
		>
			<p class="text-xs text-ink-3">{days[hovered]}</p>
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
