<script lang="ts">
	import { number } from '#lib/format.ts';

	/** How a whole divides into a few parts, with the figure that matters in the middle. */
	let {
		label,
		figure,
		note,
		parts
	}: {
		label: string;
		figure: string;
		note: string;
		parts: { name: string; color: string; value: number; href: string }[];
	} = $props();

	const RADIUS = 62;
	const ROUND = 2 * Math.PI * RADIUS;
	const GAP = 3;
	const all = $derived(parts.reduce((sum, part) => sum + part.value, 0));
	const shown = $derived(parts.filter((part) => part.value > 0));
	/** Each arc starts where the one before it ends. A sliver stays wide enough to see. */
	const arcs = $derived.by(() => {
		const least = 5;
		const room = ROUND - shown.length * least;
		let from = 0;
		return shown.map((part) => {
			const length = least + (part.value / all) * room;
			const arc = { color: part.color, from, length: shown.length > 1 ? length - GAP : length };
			from += length;
			return arc;
		});
	});
</script>

<div
	class="flex flex-1 flex-col items-center justify-center gap-6 sm:max-lg:flex-row sm:gap-8 lg:gap-6"
>
	<div class="relative size-44 shrink-0">
		<svg
			viewBox="0 0 150 150"
			class="size-full -rotate-90"
			role="img"
			aria-label="{label}: {figure}"
		>
			<circle cx="75" cy="75" r={RADIUS} fill="none" stroke="var(--sunken)" stroke-width="13" />
			{#each arcs as arc (arc.color)}
				<circle
					cx="75"
					cy="75"
					r={RADIUS}
					fill="none"
					stroke={arc.color}
					stroke-width="13"
					stroke-dasharray="{arc.length} {ROUND - arc.length}"
					stroke-dashoffset={-arc.from}
				/>
			{/each}
		</svg>
		<div class="absolute inset-0 flex flex-col items-center justify-center text-center">
			<span class="font-display text-3xl font-semibold tracking-[-0.03em]">{figure}</span>
			<span class="mt-0.5 max-w-24 text-[0.8rem] leading-tight text-ink-3">{note}</span>
		</div>
	</div>
	<ul class="w-full space-y-0.5 sm:max-lg:max-w-64">
		{#each parts as part (part.name)}
			<li>
				<a
					href={part.href}
					data-sveltekit-reset="false"
					class="-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-tint"
				>
					<span class="size-2.5 rounded-[3px]" style="background: {part.color}"></span>
					<span class="flex-1 text-ink-2">{part.name}</span>
					<span class="font-medium tabular-nums">{number(part.value)}</span>
				</a>
			</li>
		{/each}
	</ul>
</div>
