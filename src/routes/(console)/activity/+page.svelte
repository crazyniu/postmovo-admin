<script lang="ts">
	import { useClock } from '#lib/format.ts';
	import Empty from '#lib/ui/empty.svelte';
	import Event from '#lib/ui/event.svelte';
	import Head from '#lib/ui/head.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Tabs from '#lib/ui/tabs.svelte';

	let { data } = $props();
	const clock = useClock();

	/** The entries of one day stand together, newest day first. */
	const days = $derived.by(() => {
		const now = Date.now();
		const near = new Map([
			[clock.day(now), 'Today'],
			[clock.day(now - 86_400_000), 'Yesterday']
		]);
		const found: { day: string; events: typeof data.events }[] = [];
		for (const event of data.events) {
			const day = near.get(clock.day(event.at)) ?? clock.day(event.at);
			if (found.at(-1)?.day !== day) found.push({ day, events: [] });
			found.at(-1)!.events.push(event);
		}
		return found;
	});
</script>

<Head title="Activity" note="What was done in this console" />

<Panel flush>
	<div class="px-5 py-4">
		<Tabs
			label="Kind"
			name="kind"
			options={[
				{ value: '', label: 'Everything', count: data.counts[''] },
				{ value: 'changes', label: 'Changes', count: data.counts.changes },
				{ value: 'sign-ins', label: 'Sign-ins', count: data.counts['sign-ins'] }
			]}
		/>
	</div>
	{#each days as group (group.day)}
		<section>
			<h2 class="border-y border-line bg-tint px-5 py-2 text-[0.8rem] font-medium text-ink-2">
				{group.day}
			</h2>
			<ul class="py-1.5">
				{#each group.events as entry (entry.id)}
					<li class="transition-colors hover:bg-tint"><Event {entry} /></li>
				{/each}
			</ul>
		</section>
	{:else}
		<Empty title="Nothing recorded yet" />
	{/each}
	{#if data.events.length}
		<Pages total={data.total} size={data.size} current={data.page} />
	{/if}
</Panel>
