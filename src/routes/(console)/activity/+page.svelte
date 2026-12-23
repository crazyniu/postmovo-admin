<script lang="ts">
	import { useClock } from '#lib/format.ts';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Table from '#lib/ui/table.svelte';
	import Tabs from '#lib/ui/tabs.svelte';

	let { data } = $props();
	const clock = useClock();
	const names: Record<string, string> = {
		'signed-in': 'Signed in',
		'signed-out': 'Signed out',
		'sign-in-refused': 'Sign-in refused',
		'plan-given': 'Plan changed',
		'trial-extended': 'Trial changed',
		'customer-signed-out': 'Customer signed out',
		'password-changed': 'Password changed',
		'passkey-added': 'Passkey added',
		'passkey-removed': 'Passkey removed',
		'authenticator-changed': 'Authenticator changed',
		'recovery-codes-replaced': 'Recovery codes replaced',
		'sessions-ended': 'Other sessions ended'
	};
</script>

{#snippet details(event: (typeof data.events)[number])}
	{#if event.target_id}
		<a href="/customers/{event.target_id}" class="font-medium text-ink hover:underline">
			{event.target}
		</a>{event.detail ? ',' : ''}
	{/if}
	{event.detail}
{/snippet}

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
	{#if data.events.length}
		<Table
			label="Activity"
			columns={[
				{ label: 'When' },
				{ label: 'What' },
				{ label: 'Details', class: 'max-sm:hidden' },
				{ label: 'Who', class: 'max-lg:hidden' },
				{ label: 'From', class: 'max-md:hidden' }
			]}
		>
			{#each data.events as event (event.id)}
				<tr>
					<td class="whitespace-nowrap text-ink-2 max-sm:align-top">{clock.moment(event.at)}</td>
					<td
						class="font-medium whitespace-nowrap max-sm:w-full {event.action === 'sign-in-refused'
							? 'text-bad'
							: ''}"
					>
						{names[event.action] ?? event.action}
						<span class="block text-[0.8rem] font-normal whitespace-normal text-ink-3 sm:hidden">
							{@render details(event)}
						</span>
					</td>
					<td class="text-ink-2 max-sm:hidden">
						{@render details(event)}
					</td>
					<td class="text-ink-2 max-lg:hidden">{event.admin_email || 'Unknown'}</td>
					<td class="whitespace-nowrap text-ink-2 max-md:hidden">{event.ip} {event.country}</td>
				</tr>
			{/each}
		</Table>
		<Pages total={data.total} size={data.size} current={data.page} />
	{:else}
		<Empty title="Nothing recorded yet" />
	{/if}
</Panel>
