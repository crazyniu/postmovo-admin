<script lang="ts">
	import { PLAN_NAMES, type PlanId } from '#lib/plans.ts';
	import Badge from './badge.svelte';

	let { plan }: { plan: PlanId } = $props();
	const tones = { free: 'neutral', trial: 'warn', essentials: 'brand', team: 'brand' } as const;
</script>

<Badge tone={tones[plan]}>{PLAN_NAMES[plan]}</Badge>
