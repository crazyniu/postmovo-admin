<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import InstanceConfiguration from '@openpost/web/lib/components/instance-configuration.svelte';

	// Theme Studio links back to the app's Settings › Appearance; here that page is /appearance.
	const appearance = $derived(page.url.searchParams.get('tab') === 'appearance');
	$effect(() => {
		if (appearance) void goto('/appearance', { replaceState: true });
	});
</script>

{#if !appearance}
	<!-- The component picks its first section from ?section once, so remount when the sidebar switches it. -->
	{#key page.url.searchParams.get('section')}
		<InstanceConfiguration active />
	{/key}
{/if}
