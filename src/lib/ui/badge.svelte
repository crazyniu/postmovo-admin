<script lang="ts">
	import type { Snippet } from 'svelte';

	export type Tone = 'neutral' | 'brand' | 'good' | 'warn' | 'bad';
	let { tone = 'neutral', children }: { tone?: Tone; children: Snippet } = $props();
	const tones: Record<Tone, string> = {
		neutral: 'bg-sunken text-ink-2',
		brand: 'bg-brand-wash text-brand-text',
		good: 'bg-good-wash text-good',
		warn: 'bg-warn-wash text-warn',
		bad: 'bg-bad-wash text-bad'
	};
</script>

<span
	class="inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap {tones[
		tone
	]}"
>
	{@render children()}
</span>
