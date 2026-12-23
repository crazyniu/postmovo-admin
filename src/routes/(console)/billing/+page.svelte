<script lang="ts">
	import PlanBar from '#lib/charts/plan-bar.svelte';
	import { money, number, useClock } from '#lib/format.ts';
	import Badge from '#lib/ui/badge.svelte';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import PlanBadge from '#lib/ui/plan-badge.svelte';
	import Table from '#lib/ui/table.svelte';

	let { data } = $props();
	const clock = useClock();
	const figures = $derived([
		{ label: 'Paying customers', value: number(data.paying) },
		{ label: 'Payments overdue', value: number(data.pastDue), bad: data.pastDue > 0 },
		{ label: 'Trials running', value: number(data.byPlan.trial) },
		{ label: 'Trials ending in 7 days', value: number(data.ending) }
	]);
</script>

<Head title="Billing" />

<div class="grid gap-5 lg:grid-cols-3">
	<section class="on-night rounded-2xl bg-night p-6 text-night-ink lg:col-span-2">
		<p class="text-night-ink-2">Monthly revenue</p>
		<p class="mt-2 font-display text-5xl font-semibold tracking-[-0.04em]">{money(data.revenue)}</p>
		<p class="mt-2 text-night-ink-2">
			{data.paying
				? `${money(data.revenue * 12)} a year at today's subscriptions`
				: 'Subscriptions count here once customers can pay through Paddle.'}
		</p>
		<dl
			class="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-night-line pt-5 sm:grid-cols-4"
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

	<Panel
		title="On more than Free"
		note="Paid plans, plans you gave, and trials"
		flush
		class="lg:col-span-3"
	>
		{#if data.organizations.length}
			<Table
				label="Organizations on more than Free"
				columns={[
					{ label: 'Organization' },
					{ label: 'Plan' },
					{ label: 'Paid by' },
					{ label: 'Channels', end: true },
					{ label: 'A month', end: true },
					{ label: 'Next' }
				]}
			>
				{#each data.organizations as row (row.id)}
					<tr class="relative">
						<td>
							{#if row.user_id}
								<a
									href="/customers/{row.user_id}"
									class="block max-w-72 truncate font-medium after:absolute after:inset-0"
								>
									{row.name}
								</a>
							{:else}
								<span class="block max-w-72 truncate font-medium">{row.name}</span>
							{/if}
							<span class="block max-w-72 truncate text-[0.8rem] text-ink-3">
								{row.email ?? 'No owner'}
							</span>
						</td>
						<td><PlanBadge plan={row.in_effect} /></td>
						<td>
							{#if row.subscription_status === 'past_due' && row.paying}
								<Badge tone="bad">Payment overdue</Badge>
							{:else}
								<span class="text-ink-2">
									{row.paying
										? row.billing_cycle === 'yearly'
											? 'Paddle, yearly'
											: 'Paddle, monthly'
										: row.in_effect === 'trial'
											? 'Free trial'
											: 'Given by you'}
								</span>
							{/if}
						</td>
						<td class="text-end tabular-nums">
							{number(row.used_channels)}{row.in_effect === 'trial'
								? ''
								: ` of ${number(row.channels ?? 0)}`}
						</td>
						<td class="text-end tabular-nums">{row.paying ? money(row.revenue) : ''}</td>
						<td class="whitespace-nowrap text-ink-2">
							{#if row.in_effect === 'trial'}
								Ends {clock.day(row.trial_ends_at!)}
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
		{:else}
			<Empty title="Everyone is on Free" note="Trials and paid plans appear here." />
		{/if}
	</Panel>
</div>
