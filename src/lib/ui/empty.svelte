<script lang="ts">
	let { title, note }: { title: string; note?: string } = $props();
</script>

<div class="px-5 py-10 text-center">
	<p class="font-medium">{title}</p>
	{#if note}<p class="mx-auto mt-1 max-w-sm text-ink-3">{note}</p>{/if}
</div>
