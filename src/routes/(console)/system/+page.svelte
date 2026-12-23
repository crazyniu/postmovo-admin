<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Chart from '#lib/charts/chart.svelte';
	import Days from '#lib/charts/days.svelte';
	import Outcome from '#lib/charts/outcome.svelte';
	import Uptime from '#lib/charts/uptime.svelte';
	import { ago, number, percent, words } from '#lib/format.ts';
	import Badge from '#lib/ui/badge.svelte';
	import Button from '#lib/ui/button.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Paged from '#lib/ui/paged.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Stats from '#lib/ui/stats.svelte';

	let { data } = $props();
	let checking = $state(false);
	async function check() {
		checking = true;
		await refreshAll();
		checking = false;
	}
	const down = $derived(data.services.filter((service) => !service.ok));
	const headline = $derived(
		down.length === 0
			? 'Everything works'
			: down.length === 1
				? `${down[0]!.name} needs a look`
				: `${number(down.length)} services need a look`
	);

	/** How far back the share of time reaches, until there are thirty days of it. */
	function span(service: { all: number; since: number }) {
		if (!service.all) return '';
		const days = Math.round((Date.now() - service.since) / 86_400_000);
		return days < 1 ? 'today' : days === 1 ? '1 day' : `${number(days)} days`;
	}

	const queue = $derived(data.jobs?.queue ?? []);
	const sum = (key: 'waiting' | 'late' | 'running' | 'done' | 'failed') =>
		queue.reduce((all, row) => all + row[key], 0);
	const stats = $derived([
		{ label: 'Done', value: number(sum('done')), note: 'in the last 24 hours' },
		{
			label: 'Waiting',
			value: number(sum('waiting')),
			note: sum('running') ? `${number(sum('running'))} running now` : 'None running now'
		},
		{
			label: 'Late',
			value: number(sum('late')),
			bad: sum('late') > 0,
			note: 'by more than 10 minutes'
		},
		{
			label: 'Failed',
			value: number(sum('failed')),
			bad: sum('failed') > 0,
			note: 'in the last 7 days'
		}
	]);
	const series = $derived([
		{ name: 'Done or waiting', color: 'var(--chart-1)', values: data.jobs?.done ?? [] },
		{ name: 'Failed', color: 'var(--chart-bad)', values: data.jobs?.failed ?? [] }
	]);
	const kinds = $derived(queue.toSorted((a, b) => b.done + b.failed - a.done - a.failed));
	const longest = $derived(Math.max(0, ...queue.map((row) => row.done + row.failed)));
</script>

<Head title="System" note="What customers depend on, checked every five minutes">
	<Button busy={checking} onclick={check}>
		{#if !checking}<RefreshCw class="size-4" />{/if}Check now
	</Button>
</Head>

<section class="rounded-2xl border border-line bg-panel">
	<header class="flex items-center gap-4 px-5 py-5">
		<span
			class="grid size-12 shrink-0 place-items-center rounded-2xl {down.length
				? 'bg-bad-wash text-bad'
				: 'bg-good-wash text-good'}"
		>
			{#if down.length}<CircleAlert class="size-6" />{:else}<CircleCheck class="size-6" />{/if}
		</span>
		<div class="min-w-0 flex-1">
			<h2 class="text-xl tracking-[-0.02em]">{headline}</h2>
			<p class="text-ink-2">
				{number(data.services.length - down.length)} of {number(data.services.length)} services are
				well
			</p>
		</div>
	</header>
	<ul>
		{#each data.services as service (service.name)}
			<li
				class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 border-t border-line px-5 py-4 lg:grid-cols-[13rem_minmax(0,1fr)_5.5rem_5rem]"
			>
				<span class="min-w-0">
					<span class="flex items-center gap-2 font-medium">
						{#if service.ok}
							<CircleCheck class="size-4 shrink-0 text-good" />
						{:else}
							<CircleAlert class="size-4 shrink-0 text-bad" />
						{/if}
						{service.name}
					</span>
					<span
						class="mt-0.5 block truncate ps-6 text-[0.8rem] {service.ok
							? 'text-ink-3'
							: 'text-bad'}"
					>
						{service.note || 'Answers'}
					</span>
				</span>
				<span class="max-lg:order-last max-lg:col-span-full">
					<Uptime name={service.name} slots={service.slots} />
				</span>
				<span class="text-end max-lg:hidden">
					<span class="block font-medium tabular-nums">
						{service.all ? percent(service.well, service.all) : ''}
					</span>
					<span class="block text-[0.8rem] whitespace-nowrap text-ink-3">{span(service)}</span>
				</span>
				<span class="text-end">
					{#if service.milliseconds}
						<span class="block font-medium tabular-nums">{number(service.milliseconds)} ms</span>
						<span class="block text-[0.8rem] text-ink-3">just now</span>
					{/if}
				</span>
			</li>
		{/each}
	</ul>
	<p
		class="flex justify-between border-t border-line px-5 py-2.5 text-[0.8rem] text-ink-3 lg:ps-[15.75rem] lg:pe-[14.75rem]"
	>
		<span>24 hours ago</span><span>Now</span>
	</p>
</section>

{#if data.jobs}
	<h2 class="mt-8 mb-4 text-lg">Background jobs</h2>
	<Stats {stats} />
	<div class="mt-5 grid gap-5 lg:grid-cols-5">
		<Chart
			class="lg:col-span-3"
			title="By hour"
			figure={number([...data.jobs.done, ...data.jobs.failed].reduce((all, n) => all + n, 0))}
			note="in the last 24 hours"
			first="Hour"
			days={data.jobs.hours}
			{series}
		>
			<Days label="Background jobs by hour" days={data.jobs.hours} {series} />
		</Chart>
		<Panel title="By kind" note="Done today, failed in the last 7 days" flush class="lg:col-span-2">
			<Paged rows={kinds} size={6}>
				{#snippet children(rows)}
					<ul class="space-y-3.5 px-5 pb-5">
						{#each rows as row (row.type)}
							<li>
								<span class="mb-1.5 flex items-center gap-3">
									<span class="min-w-0 flex-1 truncate font-medium">{row.name}</span>
									{#if row.late}<Badge tone="bad">{number(row.late)} late</Badge>{/if}
									{#if row.failed}
										<span class="text-[0.8rem] text-bad tabular-nums">
											{number(row.failed)} failed
										</span>
									{/if}
									<span class="text-ink-2 tabular-nums">{number(row.done)}</span>
								</span>
								<Outcome good={row.done} bad={row.failed} {longest} />
							</li>
						{:else}
							<Empty title="No job yet" />
						{/each}
					</ul>
				{/snippet}
			</Paged>
		</Panel>
	</div>

	<Panel title="What went wrong" note="Failed jobs of the last 30 days" flush class="mt-5">
		{#if data.jobs.failures.length}
			<Paged rows={data.jobs.failures} size={6}>
				{#snippet children(rows)}
					<ul class="border-t border-line">
						{#each rows as row (row.type + row.reason)}
							<li class="flex items-start gap-3.5 border-t border-line px-5 py-3 first:border-t-0">
								<span
									class="grid h-9 min-w-9 place-items-center rounded-lg bg-bad-wash px-2 font-display font-semibold text-bad tabular-nums"
									title="Times it happened"
								>
									{number(row.n)}
								</span>
								<span class="min-w-0 flex-1">
									<span class="flex items-baseline justify-between gap-3">
										<span class="font-medium">{row.name}</span>
										<span class="shrink-0 text-[0.8rem] text-ink-3">{ago(row.last)}</span>
									</span>
									<span
										class="line-clamp-2 text-[0.8rem] wrap-anywhere text-ink-2"
										title={row.reason}
									>
										{row.reason.includes(' ') ? row.reason : words(row.reason)}
									</span>
								</span>
							</li>
						{/each}
					</ul>
				{/snippet}
			</Paged>
		{:else}
			<Empty good icon={CircleCheck} title="No job failed" />
		{/if}
	</Panel>
{/if}
