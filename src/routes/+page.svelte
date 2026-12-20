<script lang="ts">
	import InstanceSettingsTab from '@openpost/web/lib/components/settings/InstanceSettingsTab.svelte';
	import { auth } from '@openpost/web/lib/stores/auth.ts';
</script>

<InstanceSettingsTab userID={$auth.user?.id ?? ''} active />
