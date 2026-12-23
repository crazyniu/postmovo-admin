<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';

	let { text, bad = false }: { text: string; bad?: boolean } = $props();
</script>

<p
	role={bad ? 'alert' : 'status'}
	class="mb-5 flex items-center gap-2.5 rounded-xl px-4 py-3 font-medium {bad
		? 'bg-bad-wash text-bad'
		: 'bg-good-wash text-good'}"
>
	{#if bad}<CircleAlert class="size-4.5 shrink-0" />{:else}<Check class="size-4.5 shrink-0" />{/if}
	{text}
</p>
