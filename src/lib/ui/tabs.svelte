<script lang="ts">
	import { page } from '$app/state';

	/** A row of links that change one search parameter. */
	let {
		label,
		name,
		options,
		fallback = ''
	}: {
		label: string;
		name: string;
		options: { value: string; label: string }[];
		/** The value while the address names none. */
		fallback?: string;
	} = $props();

	const current = $derived(page.url.searchParams.get(name) ?? fallback);
	function address(value: string): string {
		const query = new URLSearchParams(page.url.search);
		query.delete('page');
		if (value === fallback) query.delete(name);
		else query.set(name, value);
		return query.size ? `?${query}` : page.url.pathname;
	}
</script>

<nav aria-label={label} class="inline-flex rounded-lg border border-line bg-sunken p-0.5">
	{#each options as option (option.value)}
		{const chosen = $derived(option.value === current)}
		<a
			href={address(option.value)}
			aria-current={chosen ? 'true' : undefined}
			data-sveltekit-reset="false"
			data-sveltekit-replacestate
			class="flex h-8 items-center rounded-md px-3 text-sm whitespace-nowrap {chosen
				? 'bg-raised font-medium text-ink shadow-[0_1px_2px_rgb(27_20_48/0.12)]'
				: 'text-ink-2 hover:text-ink'}"
		>
			{option.label}
		</a>
	{/each}
</nav>
