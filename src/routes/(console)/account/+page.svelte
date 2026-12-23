<script lang="ts">
	import { enhance } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import Fingerprint from '@lucide/svelte/icons/fingerprint-pattern';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import LifeBuoy from '@lucide/svelte/icons/life-buoy';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import { ago, device, useClock } from '#lib/format.ts';
	import { addPasskey, usePasskey } from '#lib/passkey.ts';
	import Badge from '#lib/ui/badge.svelte';
	import Button from '#lib/ui/button.svelte';
	import Dialog from '#lib/ui/dialog.svelte';
	import Event from '#lib/ui/event.svelte';
	import Field from '#lib/ui/field.svelte';
	import Head from '#lib/ui/head.svelte';
	import Notice from '#lib/ui/notice.svelte';
	import Paged from '#lib/ui/paged.svelte';
	import Panel from '#lib/ui/panel.svelte';
	import Toast from '#lib/ui/toast.svelte';

	let { data, form } = $props();
	const clock = useClock();
	const admin = $derived(data.admin);
	const protectedBySecond = $derived(admin.hasAuthenticator || admin.passkeys > 0);

	type Step = 'password' | 'passkey' | 'authenticator' | 'codes' | 'sessions' | 'remove';
	let asking = $state<Step | null>(null);
	let open = $state<Step | null>(null);
	let removing = $state<{ id: string; name: string } | null>(null);
	let busy = $state(false);
	let problem = $state('');
	let passkeyName = $state('');
	let notice = $state('');

	/** Opens a change, after asking who is there when that was a while ago. */
	function begin(step: Step) {
		problem = '';
		notice = '';
		if (data.confirmed) open = step;
		else asking = step;
	}
	async function confirmed() {
		await refreshAll();
		open = asking;
		asking = null;
	}
	async function confirmWithPasskey() {
		busy = true;
		problem = '';
		try {
			await usePasskey('/account/confirm');
			await confirmed();
		} catch (error) {
			problem = error instanceof Error ? error.message : 'The passkey did not work.';
		} finally {
			busy = false;
		}
	}
	async function savePasskey(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		problem = '';
		try {
			await addPasskey('/account/passkey', passkeyName);
			open = null;
			passkeyName = '';
			notice = 'The passkey is saved. Other sessions are signed out.';
			await refreshAll();
		} catch (error) {
			problem = error instanceof Error ? error.message : 'The passkey was not saved.';
		} finally {
			busy = false;
		}
	}
	/** Keeps the dialog open while there is something to fix or to read in it. */
	const send = () => {
		busy = true;
		notice = '';
		return async ({
			result,
			update
		}: {
			result: { type: string; data?: Record<string, unknown> };
			update: (options?: { reset?: boolean }) => Promise<void>;
		}) => {
			await update({ reset: false });
			busy = false;
			if (result.type !== 'success') return;
			if (result.data?.confirmed) await confirmed();
			else if (!result.data?.codes && !result.data?.authenticator) open = null;
		};
	};
	const bind = (step: Step) => ({
		get: () => open === step,
		set: (value: boolean) => (open = value ? step : null)
	});
	const text = $derived(notice || form?.done || '');
</script>

<Head title="Your sign-in" note={admin.email} />

<Toast {text} of={notice || form} />
{#if !protectedBySecond}
	<Notice bad text="Add a passkey or an authenticator app. The other pages open after that." />
{/if}

<div class="grid items-start gap-5 xl:grid-cols-2">
	<Panel title="Ways to sign in" flush>
		<ul
			class="[&>li]:flex [&>li]:items-start [&>li]:gap-4 [&>li]:border-t [&>li]:border-line [&>li]:px-5 [&>li]:py-4 [&>li:first-child]:border-t-0"
		>
			<li class="flex-wrap">
				<Fingerprint class="mt-0.5 size-5 shrink-0 text-ink-3" />
				<div class="min-w-0 flex-1">
					<p class="font-medium">Passkeys</p>
					<p class="text-[0.8rem] text-ink-3">
						Fingerprint, face or a security key. Opens the console alone.
					</p>
				</div>
				<Button onclick={() => begin('passkey')}>Add</Button>
				{#if data.passkeys.length}
					<ul class="w-full divide-y divide-line rounded-xl border border-line bg-tint sm:ms-9">
						{#each data.passkeys as passkey (passkey.id)}
							<li class="flex items-center gap-3 py-2 ps-3.5 pe-1.5">
								<span class="min-w-0 flex-1">
									<span class="block truncate font-medium">{passkey.name}</span>
									<span class="block text-[0.8rem] text-ink-3">
										{passkey.last_used_at
											? `Last used ${ago(passkey.last_used_at)}`
											: `Added ${clock.day(passkey.created_at)}`}
									</span>
								</span>
								<Button
									look="quiet"
									aria-label="Remove {passkey.name}"
									onclick={() => {
										removing = passkey;
										begin('remove');
									}}
								>
									Remove
								</Button>
							</li>
						{/each}
					</ul>
				{/if}
			</li>
			<li>
				<KeyRound class="mt-0.5 size-5 shrink-0 text-ink-3" />
				<div class="min-w-0 flex-1">
					<p class="font-medium">Password</p>
					<p class="text-[0.8rem] text-ink-3">Always asks for a second step.</p>
				</div>
				<Button onclick={() => begin('password')}>Change</Button>
			</li>
			<li>
				<Smartphone class="mt-0.5 size-5 shrink-0 text-ink-3" />
				<div class="min-w-0 flex-1">
					<p class="flex items-center gap-2 font-medium">
						Authenticator app
						{#if admin.hasAuthenticator}<Badge tone="good">On</Badge>{:else}<Badge>Off</Badge>{/if}
					</p>
					<p class="text-[0.8rem] text-ink-3">Six digits after the password.</p>
				</div>
				<Button onclick={() => begin('authenticator')}>
					{admin.hasAuthenticator ? 'Replace' : 'Set up'}
				</Button>
			</li>
			<li>
				<LifeBuoy class="mt-0.5 size-5 shrink-0 text-ink-3" />
				<div class="min-w-0 flex-1">
					<p class="font-medium">Recovery codes</p>
					<p class="text-[0.8rem] text-ink-3">
						{data.recoveryCodes} left, for when the phone is not at hand.
					</p>
				</div>
				<Button onclick={() => begin('codes')}>New codes</Button>
			</li>
		</ul>
	</Panel>

	<div class="grid min-w-0 gap-5">
		<Panel title="Signed in on" flush>
			{#snippet actions()}
				{#if data.sessions.length > 1}
					<Button onclick={() => begin('sessions')}>End the others</Button>
				{/if}
			{/snippet}
			<Paged rows={data.sessions} size={4}>
				{#snippet children(rows)}
					<ul class="pb-2">
						{#each rows as session (session.id)}
							<li class="flex items-center gap-3 border-t border-line px-5 py-3 first:border-t-0">
								<div class="min-w-0 flex-1">
									<p class="font-medium">{device(session.user_agent)}</p>
									<p class="text-[0.8rem] text-ink-3">
										{[session.ip, session.country].filter(Boolean).join(' ')}, since
										{clock.moment(session.created_at)}
									</p>
								</div>
								{#if session.current}
									<Badge tone="good">This one</Badge>
								{:else}
									<span class="text-[0.8rem] text-ink-3">{ago(session.last_seen_at)}</span>
								{/if}
							</li>
						{/each}
					</ul>
				{/snippet}
			</Paged>
		</Panel>

		<Panel title="Latest sign-ins" more="/activity?kind=sign-ins" flush>
			<ul class="pb-2">
				{#each data.signIns as entry (entry.id)}
					<li><Event {entry} own /></li>
				{/each}
			</ul>
		</Panel>
	</div>
</div>

<Dialog
	title="Confirm it is you"
	note="Changes to your sign-in ask for this every 15 minutes."
	bind:open={() => asking !== null, (value) => (asking = value ? asking : null)}
>
	{#if admin.passkeys > 0}
		<Button look="primary" class="w-full" {busy} onclick={confirmWithPasskey}>
			<Fingerprint class="size-4" />Use a passkey
		</Button>
	{/if}
	{#if admin.hasAuthenticator}
		<form
			method="POST"
			action="?/confirm"
			{@attach enhance(send)}
			class="mt-4 flex items-end gap-2"
		>
			<Field
				class="flex-1"
				label="{admin.passkeys > 0 ? 'Or a' : 'A'} code from your authenticator app"
				name="code"
				autocomplete="one-time-code"
				inputmode="numeric"
				required
			/>
			<Button type="submit" {busy}>Confirm</Button>
		</form>
	{/if}
	{#if !protectedBySecond}
		<p class="text-ink-2">Sign out and sign in again, then come back here.</p>
	{/if}
	{#if problem || form?.confirmError}
		<p role="alert" class="mt-3 text-bad">{problem || form?.confirmError}</p>
	{/if}
</Dialog>

<Dialog
	title="Add a passkey"
	note="Your browser asks where to keep it. Every other session is signed out."
	bind:open={bind('passkey').get, bind('passkey').set}
>
	<form onsubmit={savePasskey} class="space-y-4">
		<Field label="Name" placeholder="MacBook" maxlength={60} required bind:value={passkeyName} />
		{#if problem}<p role="alert" class="text-bad">{problem}</p>{/if}
		<div class="flex justify-end gap-2">
			<Button onclick={() => (open = null)}>Cancel</Button>
			<Button look="primary" type="submit" {busy}>Add passkey</Button>
		</div>
	</form>
</Dialog>

<Dialog
	title="Change your password"
	note="Every other session is signed out."
	bind:open={bind('password').get, bind('password').set}
>
	<form method="POST" action="?/password" {@attach enhance(send)} class="space-y-4">
		<input type="text" autocomplete="username" value={admin.email} readonly hidden />
		<Field
			label="New password"
			hint="At least 12 characters."
			error={form?.error}
			name="password"
			type="password"
			autocomplete="new-password"
			minlength={12}
			required
		/>
		<div class="flex justify-end gap-2">
			<Button onclick={() => (open = null)}>Cancel</Button>
			<Button look="primary" type="submit" {busy}>Change password</Button>
		</div>
	</form>
</Dialog>

<Dialog
	title={admin.hasAuthenticator ? 'Replace the authenticator app' : 'Set up an authenticator app'}
	bind:open={bind('authenticator').get, bind('authenticator').set}
>
	{#if form?.authenticator || form?.codeError}
		{#if form.authenticator}
			<div class="flex flex-col items-center gap-4">
				<!-- The server draws this picture itself, from the secret it just made. -->
				<div class="w-48 rounded-xl bg-white p-2">{@html form.authenticator.picture}</div>
				<p class="text-center text-ink-2">
					Scan it with your app, or type this key:<br />
					<code class="font-medium wrap-anywhere text-ink">{form.authenticator.secret}</code>
				</p>
			</div>
		{/if}
		<form method="POST" action="?/saveAuthenticator" {@attach enhance(send)} class="mt-5 space-y-4">
			<Field
				label="Code the app shows now"
				error={form.codeError}
				name="code"
				autocomplete="one-time-code"
				inputmode="numeric"
				required
			/>
			<div class="flex justify-end gap-2">
				<Button onclick={() => (open = null)}>Cancel</Button>
				<Button look="primary" type="submit" {busy}>Save</Button>
			</div>
		</form>
	{:else}
		<form method="POST" action="?/newAuthenticator" {@attach enhance(send)}>
			<p class="text-ink-2">
				You get a QR code for Google Authenticator, 1Password or a similar app.{admin.hasAuthenticator
					? ' The present entry works until you save the new one.'
					: ''}
			</p>
			{#if form?.error}<p role="alert" class="mt-3 text-bad">{form.error}</p>{/if}
			<div class="mt-5 flex justify-end gap-2">
				<Button onclick={() => (open = null)}>Cancel</Button>
				<Button look="primary" type="submit" {busy}>Show the QR code</Button>
			</div>
		</form>
	{/if}
</Dialog>

<Dialog
	title={form?.codes ? 'Save these codes now' : 'New recovery codes'}
	note={
		form?.codes
			? 'They are shown only once. Each one signs you in once, after the password.'
			: 'The codes you have now stop working.'
	}
	bind:open={bind('codes').get, bind('codes').set}
>
	{#if form?.codes}
		<ul
			class="grid grid-cols-1 gap-2 rounded-xl bg-sunken p-4 text-center text-[0.8rem] font-medium whitespace-nowrap tabular-nums sm:grid-cols-2"
		>
			{#each form.codes as code (code)}<li>{code}</li>{/each}
		</ul>
		<div class="mt-5 flex justify-end gap-2">
			<Button onclick={() => navigator.clipboard.writeText(form?.codes?.join('\n') ?? '')}>
				Copy
			</Button>
			<Button look="primary" onclick={() => (open = null)}>I saved them</Button>
		</div>
	{:else}
		<form
			method="POST"
			action="?/recoveryCodes"
			{@attach enhance(send)}
			class="flex justify-end gap-2"
		>
			<Button onclick={() => (open = null)}>Cancel</Button>
			<Button look="primary" type="submit" {busy}>Make new codes</Button>
		</form>
	{/if}
</Dialog>

<Dialog
	title="Remove {removing?.name}"
	note="It no longer opens this console. Delete it on the device too."
	bind:open={bind('remove').get, bind('remove').set}
>
	<form method="POST" action="?/removePasskey" {@attach enhance(send)}>
		<input type="hidden" name="id" value={removing?.id} />
		{#if form?.error}<p role="alert" class="mb-4 text-bad">{form.error}</p>{/if}
		<div class="flex justify-end gap-2">
			<Button onclick={() => (open = null)}>Cancel</Button>
			<Button look="danger" type="submit" {busy}>Remove passkey</Button>
		</div>
	</form>
</Dialog>

<Dialog
	title="End the other sessions"
	note="Only this browser stays signed in."
	bind:open={bind('sessions').get, bind('sessions').set}
>
	<form method="POST" action="?/endSessions" {@attach enhance(send)} class="flex justify-end gap-2">
		<Button onclick={() => (open = null)}>Cancel</Button>
		<Button look="danger" type="submit" {busy}>End the others</Button>
	</form>
</Dialog>
