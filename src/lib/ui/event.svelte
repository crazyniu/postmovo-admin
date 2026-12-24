<script lang="ts" module>
	export interface ConsoleEntry {
		id: number;
		at: number;
		admin_email: string;
		action: string;
		target: string;
		target_id: string;
		detail: string;
		ip: string;
		country: string;
	}
</script>

<script lang="ts">
	import Ban from '@lucide/svelte/icons/ban';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CreditCard from '@lucide/svelte/icons/credit-card';
	import Fingerprint from '@lucide/svelte/icons/fingerprint-pattern';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import LifeBuoy from '@lucide/svelte/icons/life-buoy';
	import LogIn from '@lucide/svelte/icons/log-in';
	import LogOut from '@lucide/svelte/icons/log-out';
	import ShieldAlert from '@lucide/svelte/icons/shield-alert';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import Trash from '@lucide/svelte/icons/trash-2';
	import type { Component } from 'svelte';
	import { useClock } from '#lib/format.ts';

	/** One thing that happened in the console. */
	let { entry, own = false }: { entry: ConsoleEntry; own?: boolean } = $props();
	const clock = useClock();

	type Look = 'quiet' | 'change' | 'bad' | 'good';
	const KINDS: Record<string, [string, Component<{ class?: string }>, Look]> = {
		'signed-in': ['Signed in', LogIn, 'quiet'],
		'signed-out': ['Signed out', LogOut, 'quiet'],
		'sign-in-refused': ['Sign-in refused', ShieldAlert, 'bad'],
		'plan-given': ['Plan changed', CreditCard, 'change'],
		'trial-extended': ['Trial changed', CalendarClock, 'change'],
		'customer-signed-out': ['Customer signed out', LogOut, 'change'],
		'customer-disabled': ['Account disabled', Ban, 'bad'],
		'customer-enabled': ['Account enabled', CircleCheck, 'good'],
		'customer-deletion-requested': ['Deletion requested', Trash, 'bad'],
		'customer-kept': ['Deletion taken back', CircleCheck, 'good'],
		'password-changed': ['Password changed', KeyRound, 'change'],
		'passkey-added': ['Passkey added', Fingerprint, 'change'],
		'passkey-removed': ['Passkey removed', Fingerprint, 'change'],
		'authenticator-changed': ['Authenticator changed', Smartphone, 'change'],
		'recovery-codes-replaced': ['Recovery codes replaced', LifeBuoy, 'change'],
		'sessions-ended': ['Other sessions ended', LogOut, 'change']
	};
	const looks: Record<Look, string> = {
		quiet: 'bg-sunken text-ink-3',
		change: 'bg-brand-wash text-brand-text',
		bad: 'bg-bad-wash text-bad',
		good: 'bg-good-wash text-good'
	};
	const [name, Icon, look] = $derived(
		KINDS[entry.action] ?? [entry.action, CircleCheck, 'quiet' as const]
	);
	const place = $derived([entry.ip, entry.country].filter(Boolean).join(' '));
</script>

<div class="flex items-center gap-3.5 px-5 py-2.5">
	<span class="grid size-9 shrink-0 place-items-center rounded-full {looks[look]}">
		<Icon class="size-4" />
	</span>
	<span class="min-w-0 flex-1">
		<span class="block">
			<span class="me-1 font-medium">{name}</span>
			<span class="text-ink-2">
				{#if entry.target_id}
					<a
						href="/customers/{entry.target_id}"
						class="font-medium text-brand-text hover:underline"
					>
						{entry.target}
					</a>{entry.detail ? ',' : ''}
				{/if}
				{entry.detail}
			</span>
		</span>
		<span class="block truncate text-[0.8rem] text-ink-3">
			{own ? place : [entry.admin_email || 'Someone unknown', place].filter(Boolean).join(', ')}
		</span>
	</span>
	<span class="shrink-0 text-[0.8rem] text-ink-3 tabular-nums">
		{own ? clock.moment(entry.at) : clock.time(entry.at)}
	</span>
</div>
