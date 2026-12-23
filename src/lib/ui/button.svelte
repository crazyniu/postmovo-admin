<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

	type Look = 'primary' | 'plain' | 'quiet' | 'danger';
	let {
		look = 'plain',
		size = 'normal',
		href,
		busy = false,
		disabled = false,
		class: extra = '',
		children,
		...rest
	}: {
		look?: Look;
		size?: 'normal' | 'large' | 'icon';
		href?: string;
		busy?: boolean;
		disabled?: boolean;
		class?: string;
		children: Snippet;
	} & Omit<HTMLButtonAttributes & HTMLAnchorAttributes, 'type'> & {
			type?: 'button' | 'submit';
		} = $props();

	const looks: Record<Look, string> = {
		primary: 'bg-brand text-brand-ink hover:bg-[color-mix(in_oklch,var(--brand),black_12%)]',
		plain: 'border border-line-strong bg-panel text-ink hover:bg-sunken',
		quiet: 'text-ink-2 hover:bg-sunken hover:text-ink',
		danger: 'bg-bad-wash text-bad hover:bg-[color-mix(in_oklch,var(--bad-wash),var(--bad)_14%)]'
	};
	const sizes = {
		normal: 'h-9 px-3.5 text-sm rounded-lg',
		large: 'h-12 px-5 text-[0.95rem] rounded-xl',
		icon: 'size-9 rounded-lg'
	};
	const classes = $derived(
		`inline-flex shrink-0 items-center justify-center gap-2 font-medium whitespace-nowrap transition-colors ${sizes[size]} ${looks[look]} ${extra}`
	);
</script>

{#if href}
	<a {href} class={classes} {...rest}>{@render children()}</a>
{:else}
	<button
		type="button"
		class="{classes} disabled:opacity-55"
		disabled={disabled || busy}
		aria-busy={busy || undefined}
		{...rest}
	>
		{#if busy}
			<span
				class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
				aria-hidden="true"
			></span>
		{/if}
		{@render children()}
	</button>
{/if}
