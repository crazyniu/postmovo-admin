<script lang="ts">
	import { Button } from '@openpost/ui/components/button';
	import { ThemeIcon } from '@openpost/ui/themes/icons/index';
	import ThemeAppearanceSettings from '@openpost/web/lib/components/themes/theme-appearance-settings.svelte';
	import { workspaceCtx } from '@openpost/web/lib/stores/workspace.svelte.ts';
</script>

<div class="space-y-4">
	<div class="flex justify-end">
		<!-- Custom brand themes and per-workspace assignment live in Theme Studio. -->
		<Button variant="outline" size="sm" href="/themes">
			<ThemeIcon role="appearance" class="size-4" />
			Theme Studio
		</Button>
	</div>
	{#key workspaceCtx.currentWorkspace?.id}
		<ThemeAppearanceSettings />
	{/key}
</div>
