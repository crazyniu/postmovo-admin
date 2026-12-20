<script lang="ts">
	import { page } from '$app/state';
	import InstanceConfiguration from '@openpost/web/lib/components/instance-configuration.svelte';
</script>

<!-- The component picks its first section from ?section once, so remount when the sidebar switches it. -->
{#key page.url.searchParams.get('section')}
	<InstanceConfiguration active />
{/key}
