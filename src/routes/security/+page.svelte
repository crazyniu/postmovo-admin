<script lang="ts">
	import SecuritySettingsTab from '@openpost/web/lib/components/settings/SecuritySettingsTab.svelte';
	import InlineNotice from '@openpost/web/lib/components/inline-notice.svelte';
	import { createTwoStep } from '#lib/two-step.svelte.ts';

	const twoStep = createTwoStep();
</script>

<div class="mx-auto max-w-3xl space-y-6">
	{#if twoStep.missing}
		<InlineNotice
			tone="warning"
			message="Set up two-step verification to use the console. Start with the authenticator app: it also works in the PostMovo app, where a passkey made here does not."
		/>
	{/if}
	<SecuritySettingsTab signInOnly />
</div>
