<script lang="ts">
	import { number, percent } from '#lib/format.ts';
	import { PLAN_NAMES, PLANS, type PlanId } from '#lib/plans.ts';

	let { counts }: { counts: Record<PlanId, number> } = $props();
	const colors: Record<PlanId, string> = {
		agency: 'var(--chart-4)',
		team: 'var(--chart-1)',
		essentials: 'var(--chart-2)',
		trial: 'var(--chart-3)',
		free: 'var(--chart-rest)',
		none: 'var(--ink-3)'
	};
	const all = $derived(PLANS.reduce((sum, plan) => sum + counts[plan], 0));
	/** Nobody is without a plan before the Free plan has ended. */
	const shown = $derived(PLANS.filter((plan) => plan !== 'none' || counts.none > 0));
</script>

<div class="flex h-2.5 gap-[2px]" aria-hidden="true">
	{#each PLANS as plan (plan)}
		{#if counts[plan] > 0}
			<span
				class="min-w-1.5 first:rounded-s-full last:rounded-e-full"
				style="flex: {counts[plan]}; background: {colors[plan]}"
			></span>
		{/if}
	{/each}
</div>
<ul class="mt-4 space-y-3">
	{#each shown as plan (plan)}
		<li class="flex items-center gap-2.5">
			<span class="size-2.5 rounded-[3px]" style="background: {colors[plan]}"></span>
			<a href="/customers?plan={plan}" class="flex-1 text-ink-2 hover:text-ink">
				{PLAN_NAMES[plan]}
			</a>
			<span class="text-ink-3 tabular-nums">{all ? percent(counts[plan], all) : ''}</span>
			<span class="w-10 text-end font-medium tabular-nums">{number(counts[plan])}</span>
		</li>
	{/each}
</ul>
