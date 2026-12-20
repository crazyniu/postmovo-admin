<script lang="ts">
	import { page } from '$app/state';
	import ThemeStudioEditor from '@openpost/web/lib/components/themes/theme-studio-editor.svelte';
	import { workspaceCtx } from '@openpost/web/lib/stores/workspace.svelte.ts';

	const themeID = $derived(page.params.id ?? '');
</script>

{#key `${workspaceCtx.currentWorkspace?.id}:${themeID}`}
	<ThemeStudioEditor {themeID} />
{/key}
