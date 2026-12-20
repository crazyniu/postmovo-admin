<script lang="ts">
	import ThemeStudio from '@openpost/web/lib/components/themes/theme-studio.svelte';
	import { workspaceCtx } from '@openpost/web/lib/stores/workspace.svelte.ts';
</script>

{#key workspaceCtx.currentWorkspace?.id}
	<ThemeStudio />
{/key}
