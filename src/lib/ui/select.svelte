<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import type { HTMLSelectAttributes } from 'svelte/elements';

	let {
		label,
		hideLabel = false,
		options,
		value = $bindable(''),
		class: extra = '',
		...rest
	}: {
		label: string;
		hideLabel?: boolean;
		options: { value: string; label: string }[];
		value?: string;
		class?: string;
	} & Omit<HTMLSelectAttributes, 'value'> = $props();
	const id = $props.id();
</script>

<div class={extra}>
	<label for={id} class={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm font-medium'}>{label}</label>
	<div class="relative">
		<select
			{id}
			bind:value
			class="h-9 w-full appearance-none rounded-lg border border-line-strong bg-panel ps-3 pe-9 text-sm outline-none focus:border-brand"
			{...rest}
		>
			{#each options as option (option.value)}
				<option value={option.value}>{option.label}</option>
			{/each}
		</select>
		<ChevronDown
			class="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-ink-3"
		/>
	</div>
</div>
