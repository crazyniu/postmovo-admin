<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { Select } from 'bits-ui';

	let {
		label,
		hideLabel = false,
		options,
		value = $bindable(''),
		name,
		small = false,
		onpick,
		class: extra = ''
	}: {
		label: string;
		hideLabel?: boolean;
		options: { value: string; label: string }[];
		value?: string;
		name?: string;
		small?: boolean;
		onpick?: (value: string) => void;
		class?: string;
	} = $props();
	const id = $props.id();
	// The list takes an empty value for "nothing chosen", so the choice without a filter has a name.
	const EVERY = ' every';
	const inside = (outside: string) => outside || EVERY;
	const chosen = $derived(options.find((option) => option.value === value)?.label ?? '');

	function pick(next: string) {
		value = next === EVERY ? '' : next;
		onpick?.(value);
	}
</script>

<div class={extra}>
	<span id="{id}-label" class={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm font-medium'}>
		{label}
	</span>
	<Select.Root
		type="single"
		value={inside(value)}
		onValueChange={pick}
		items={options.map((option) => ({ ...option, value: inside(option.value) }))}
	>
		<Select.Trigger
			aria-labelledby="{id}-label {id}-value"
			class="flex w-full items-center justify-between gap-2 rounded-lg border border-line-strong bg-panel transition-colors hover:bg-sunken data-[state=open]:border-brand {small
				? 'h-7 ps-2.5 pe-1.5 text-[0.8rem] text-ink-2'
				: 'h-9 ps-3 pe-2.5 text-sm'}"
		>
			<span id="{id}-value" class="truncate">{chosen}</span>
			<ChevronDown class="shrink-0 text-ink-3 {small ? 'size-3.5' : 'size-4'}" />
		</Select.Trigger>
		<Select.Portal>
			<Select.Content
				sideOffset={6}
				align="start"
				class="pop z-[60] max-h-80 min-w-[max(var(--bits-select-anchor-width),5rem)] overflow-y-auto rounded-xl border border-line bg-pop p-1 shadow-pop outline-none"
			>
				<Select.Viewport>
					{#each options as option (option.value)}
						<Select.Item
							value={inside(option.value)}
							label={option.label}
							class="flex h-8 cursor-pointer items-center gap-3 rounded-lg ps-2.5 pe-2 text-sm outline-none select-none data-highlighted:bg-sunken data-selected:font-medium"
						>
							{#snippet children({ selected })}
								<span class="flex-1 truncate">{option.label}</span>
								<Check class="size-4 shrink-0 text-brand-text {selected ? '' : 'invisible'}" />
							{/snippet}
						</Select.Item>
					{/each}
				</Select.Viewport>
			</Select.Content>
		</Select.Portal>
	</Select.Root>
	{#if name}<input type="hidden" {name} {value} />{/if}
</div>
