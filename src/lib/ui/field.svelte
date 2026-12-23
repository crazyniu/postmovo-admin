<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	let {
		label,
		hint,
		error,
		value = $bindable(''),
		night = false,
		end,
		class: extra = '',
		...rest
	}: {
		label: string;
		hint?: string;
		error?: string;
		value?: string | number;
		night?: boolean;
		end?: Snippet;
		class?: string;
	} & Omit<HTMLInputAttributes, 'value'> = $props();
	const id = $props.id();
</script>

<div class={extra}>
	<label for={id} class="mb-1.5 block text-sm font-medium {night ? 'text-night-ink' : 'text-ink'}">
		{label}
	</label>
	<div class="relative">
		<input
			{id}
			bind:value
			aria-invalid={error ? true : undefined}
			aria-describedby={error || hint ? `${id}-note` : undefined}
			class="w-full border bg-transparent transition-colors {night
				? 'h-12 rounded-xl border-night-line bg-night/70 px-4 text-[0.95rem] text-night-ink placeholder:text-night-ink-2/70 hover:border-[#4a3879] focus:border-[#a98bf0]'
				: 'h-9 rounded-lg border-line-strong bg-panel px-3 text-sm placeholder:text-ink-3 focus:border-brand'} {end
				? 'pe-12'
				: ''} outline-none aria-invalid:border-bad"
			{...rest}
		/>
		{#if end}<div class="absolute inset-y-0 end-1.5 flex items-center">{@render end()}</div>{/if}
	</div>
	{#if error || hint}
		<p id="{id}-note" class="mt-1.5 text-[0.8rem] {error ? 'text-bad' : 'text-ink-3'}">
			{error || hint}
		</p>
	{/if}
</div>
