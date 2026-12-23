<script lang="ts">
	// An operator without a second factor gets one page: the one that sets it up.
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import AppLoading from '@openpost/web/lib/components/app-loading.svelte';
	import { createTwoStep } from '#lib/two-step.svelte.ts';

	let { children }: { children: Snippet } = $props();

	const twoStep = createTwoStep();
	const onSecurity = $derived(page.url.pathname === '/security');

	$effect(() => {
		if (twoStep.missing && !onSecurity) void goto('/security', { replaceState: true });
	});
</script>

{#if onSecurity || (!twoStep.loading && !twoStep.missing)}
	{@render children()}
{:else}
	<AppLoading />
{/if}
