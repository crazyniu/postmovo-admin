<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Clock from '@lucide/svelte/icons/clock';
	import Badge from './badge.svelte';

	let { status }: { status: string } = $props();
</script>

{#if status === 'published'}
	<Badge tone="good"><Check class="size-3.5" />Delivered</Badge>
{:else if status === 'failed'}
	<Badge tone="bad"><CircleAlert class="size-3.5" />Failed</Badge>
{:else if status === 'publishing'}
	<Badge tone="warn"><Clock class="size-3.5" />Waiting</Badge>
{:else}
	<Badge><Clock class="size-3.5" />Scheduled</Badge>
{/if}
