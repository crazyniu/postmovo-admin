<script lang="ts">
	import PlanBar from '#lib/charts/plan-bar.svelte';
	import Stores from '#lib/charts/stores.svelte';
	import { money, number, percent, useClock } from '#lib/format.ts';
	import { STORE_NAMES } from '#lib/plans.ts';
	import Badge from '#lib/ui/badge.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import PlanBadge from '#lib/ui/plan-badge.svelte';
	import Table from '#lib/ui/table.svelte';
	import Tabs from '#lib/ui/tabs.svelte';

	let { data } = $props();
	const clock = useClock();
	const figures = $derived([
		{ label: 'Paying customers', value: number(data.counts.paying) },
		{ label: 'Payments overdue', value: number(data.counts.overdue), bad: data.counts.overdue > 0 },
		{ label: 'Trials running', value: number(data.byPlan.trial) },
		{
			label: 'Stayed after the trial',
			value: data.stayed.ended
				? `${percent(data.stayed.pay, data.stayed.ended)}, ${number(data.stayed.pay)} of ${number(data.stayed.ended)}`
				: 'None ended yet'
		}
	]);
	const each = (cycle: string | null) => (cycle === 'yearly' ? 'yearly' : 'monthly');
</script>

<Head title="Billing" />

<div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
	<section
		class="on-night rounded-2xl bg-night p-6 ring-1 ring-line ring-inset text-night-ink sm:col-span-2"
	>
		<p class="text-night-ink-2">Monthly revenue</p>
		<p class="mt-2 font-display text-5xl font-semibold tracking-[-0.04em]">{money(data.revenue)}</p>
		<p class="mt-2 text-night-ink-2">
			{data.counts.paying
				? `${money(data.revenue * 12)} a year at today's subscriptions`
				: 'A subscription counts here once its trial is over and it is paid.'}
		</p>
		<dl
			class="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-night-line pt-5 sm:max-xl:grid-cols-4"
		>
			{#each figures as figure (figure.label)}
				<div>
					<dt class="text-[0.8rem] text-night-ink-2">{figure.label}</dt>
					<dd class="mt-1 font-display text-xl font-semibold {figure.bad ? 'text-[#ff9d9d]' : ''}">
						{figure.value}
					</dd>
				</div>
			{/each}
		</dl>
	</section>
	<Panel title="Plans"><PlanBar counts={data.byPlan} /></Panel>
	<Panel title="Where they pay"><Stores stores={data.byStore} /></Panel>

	<Panel flush class="sm:col-span-2 xl:col-span-4">
		<div class="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
			<h2 class="text-[0.95rem]">Packages and trials</h2>
			<Tabs
				label="Group"
				name="group"
				options={[
					{ value: '', label: 'All', count: data.counts.all },
					{ value: 'paying', label: 'Paying', count: data.counts.paying },
					{ value: 'overdue', label: 'Overdue', count: data.counts.overdue, bad: true },
					{ value: 'trial', label: 'Trials', count: data.counts.trial },
					{ value: 'given', label: 'Given', count: data.counts.given }
				]}
			/>
		</div>
		{#if data.organizations.length}
			<Table
				label="Organizations with a package or a trial"
				columns={[
					{ label: 'Organization' },
					{ label: 'Plan' },
					{ label: 'Pays in', class: 'max-md:hidden' },
					{ label: 'Channels', end: true, class: 'max-xl:hidden' },
					{ label: 'A month', end: true },
					{ label: 'Next', class: 'max-sm:hidden xl:ps-10!' }
				]}
			>
				{#each data.organizations as row (row.id)}
					<tr class="relative">
						<td class="max-sm:w-full max-sm:max-w-0">
							{#if row.user_id}
								<a
									href="/customers/{row.user_id}"
									class="block truncate sm:max-w-56 xl:max-w-72 font-medium after:absolute after:inset-0"
								>
									{row.name}
								</a>
							{:else}
								<span class="block truncate sm:max-w-56 xl:max-w-72 font-medium">{row.name}</span>
							{/if}
							<span class="block truncate sm:max-w-56 xl:max-w-72 text-[0.8rem] text-ink-3">
								{row.email ?? 'No owner'}
							</span>
						</td>
						<td><PlanBadge plan={row.in_effect} trialOf={row.trial_of} /></td>
						<td class="max-md:hidden">
							{#if row.subscription_status === 'past_due' && row.store}
								<Badge tone="bad">Payment overdue</Badge>
							{:else}
								<span class="text-ink-2">
									{row.store
										? `${STORE_NAMES[row.store]}, ${each(row.billing_cycle)}`
										: row.in_effect === 'trial'
											? 'No card given'
											: 'Given by you'}
								</span>
							{/if}
						</td>
						<td class="text-end tabular-nums max-xl:hidden">
							{number(row.used_channels)} of {number(row.limit)}
						</td>
						<td class="text-end tabular-nums">{row.revenue ? money(row.revenue) : ''}</td>
						<td class="whitespace-nowrap text-ink-2 max-sm:hidden xl:ps-10!">
							{#if row.in_effect === 'trial' && row.store && !row.ends_at}
								Pays {money(row.price)} on {clock.day(row.trial_over!)}
							{:else if row.in_effect === 'trial'}
								Ends {clock.day(row.trial_over!)}
							{:else if row.ends_at}
								Ends {clock.day(row.ends_at)}
							{:else if row.renews_at}
								Renews {clock.day(row.renews_at)}
							{:else}
								No end date
							{/if}
						</td>
					</tr>
				{/each}
			</Table>
			<Pages total={data.total} size={data.query.size} current={data.query.page} />
		{:else if data.query.group}
			<Empty title="Nobody in this group" />
		{:else}
			<Empty title="Nobody has a package yet" note="Trials and packages appear here." />
		{/if}
	</Panel>
</div>
