<script lang="ts">
	import { useClock } from '#lib/format.ts';
	import Empty from '#lib/ui/empty.svelte';
	import Head from '#lib/ui/head.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Table from '#lib/ui/table.svelte';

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

<Head title="Activity" note="What was done in this console" />

<Panel flush>
	{#if data.events.length}
		<Table
			label="Activity"
			columns={[
				{ label: 'When' },
				{ label: 'What' },
				{ label: 'Details' },
				{ label: 'Who' },
				{ label: 'From' }
			]}
		>
			{#each data.events as event (event.id)}
				<tr>
					<td class="whitespace-nowrap text-ink-2">{clock.moment(event.at)}</td>
					<td
						class="font-medium whitespace-nowrap {event.action === 'sign-in-refused'
							? 'text-bad'
							: ''}"
					>
						{names[event.action] ?? event.action}
					</td>
					<td class="text-ink-2">
						{#if event.target_id}
							<a href="/customers/{event.target_id}" class="font-medium text-ink hover:underline">
								{event.target}
							</a>{event.detail ? ',' : ''}
						{/if}
						{event.detail}
					</td>
					<td class="text-ink-2">{event.admin_email || 'Unknown'}</td>
					<td class="whitespace-nowrap text-ink-2">{event.ip} {event.country}</td>
				</tr>
			{/each}
		</Table>
		<Pages total={data.total} size={data.size} current={data.page} />
	{:else}
		<Empty title="Nothing recorded yet" />
	{/if}
</Panel>
