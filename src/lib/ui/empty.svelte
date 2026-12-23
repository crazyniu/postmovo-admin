<script lang="ts">
	import Inbox from '@lucide/svelte/icons/inbox';
	import type { Component } from 'svelte';

	let {
		title,
		note,
		icon: Icon = Inbox,
		good = false
	}: {
		title: string;
		note?: string;
		icon?: Component<{ class?: string }>;
		good?: boolean;
	} = $props();
</script>

<div class="m-auto flex flex-col items-center px-5 py-9 text-center">
	<span
		class="mb-3 grid size-10 place-items-center rounded-xl {good
			? 'bg-good-wash text-good'
			: 'bg-sunken text-ink-3'}"
	>
		<Icon class="size-5" />
	</span>
	<p class="font-medium">{title}</p>
	{#if note}<p class="mt-0.5 max-w-sm text-balance text-ink-3">{note}</p>{/if}
</div>
