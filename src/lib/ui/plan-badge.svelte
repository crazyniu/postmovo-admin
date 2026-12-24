<script lang="ts">
	import { PLAN_NAMES, type PackageId, type PlanId } from '#lib/plans.ts';
	import Badge from './badge.svelte';

	/** `trialOf` names the package of a trial where it is known. */
	let { plan, trialOf }: { plan: PlanId; trialOf?: PackageId } = $props();
	const tones = {
		none: 'neutral',
		free: 'neutral',
		trial: 'warn',
		essentials: 'brand',
		team: 'brand',
		agency: 'brand'
	} as const;
</script>

<Badge tone={tones[plan]}>
	{plan === 'trial' && trialOf ? `${PLAN_NAMES[trialOf]} trial` : PLAN_NAMES[plan]}
</Badge>
