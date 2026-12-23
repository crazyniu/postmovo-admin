<script lang="ts">
	let {
		name,
		src,
		size = 32,
		night = false
	}: { name: string; src?: string | null; size?: number; night?: boolean } = $props();
	let broken = $state(false);
	// Pictures stored with the app have an address without a host; only full ones load from here.
	const picture = $derived(!broken && src?.startsWith('https://') ? src : null);
</script>

<span
	class="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-semibold {night
		? 'bg-[#612bd3] text-white'
		: 'bg-brand-wash text-brand-text'}"
	style="width: {size}px; height: {size}px; font-size: {size * 0.4}px"
	aria-hidden="true"
>
	{#if picture}
		<img
			src={picture}
			alt=""
			class="size-full object-cover"
			referrerpolicy="no-referrer"
			onerror={() => (broken = true)}
		/>
	{:else}
		{name.trim().charAt(0).toUpperCase() || '?'}
	{/if}
</span>
