<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { Button } from '@openpost/ui/components/button';
	import { Input } from '@openpost/ui/components/input';
	import { Label } from '@openpost/ui/components/label';
	import { ThemeIcon } from '@openpost/ui/themes/icons/index';
	import { get } from 'svelte/store';
	import { tick } from 'svelte';
	import { auth } from '@openpost/web/lib/stores/auth.ts';
	import InlineNotice from '@openpost/web/lib/components/inline-notice.svelte';

	type SecondStep = 'totp' | 'recovery_code' | 'passkey';

	let email = $state('');
	let password = $state('');
	let code = $state('');
	let mfaToken = $state('');
	let methods = $state<string[]>([]);
	let step = $state<SecondStep>('totp');
	let error = $state('');
	let busy = $state(false);

	const typesCode = $derived(step === 'totp' || step === 'recovery_code');

	function destination() {
		const next = page.url.searchParams.get('next') ?? '/';
		// Only same-site paths: never follow an absolute or protocol-relative URL.
		return next.startsWith('/') && !next.startsWith('//') ? next : '/';
	}

	async function showStep(next: SecondStep) {
		step = next;
		code = '';
		error = '';
		await tick();
		document.getElementById('code')?.focus();
	}

	function startOver() {
		mfaToken = '';
		methods = [];
		code = '';
		password = '';
		error = '';
	}

	async function finish(result: Awaited<ReturnType<typeof auth.login>>) {
		if (result.success) {
			// Customers have no business here: end the session they just opened.
			if (!get(auth).user?.is_admin) {
				await auth.logout();
				startOver();
				error = 'This account is not an instance admin.';
				return;
			}
			await goto(destination(), { replaceState: true });
			return;
		}
		if (result.requiresMfa && result.mfaToken) {
			mfaToken = result.mfaToken;
			methods = result.mfaMethods ?? [];
			await showStep(methods.includes('totp') ? 'totp' : 'passkey');
			return;
		}
		if (result.requiresEmailVerification) {
			error = 'Verify this account’s email address in the app first.';
			return;
		}
		error = result.error ?? 'Sign-in failed.';
	}

	async function run(action: () => ReturnType<typeof auth.login>) {
		if (busy) return;
		busy = true;
		error = '';
		try {
			await finish(await action());
		} finally {
			busy = false;
		}
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		void run(() => {
			if (!mfaToken) return auth.login(email.trim(), password);
			if (step === 'recovery_code') return auth.verifyRecoveryCode(mfaToken, code.trim());
			return step === 'totp'
				? auth.verifyTOTP(mfaToken, code.trim())
				: auth.verifyPasskey(mfaToken);
		});
	}
</script>

<main class="flex min-h-dvh items-center justify-center p-6">
	<form class="w-full max-w-sm space-y-5" onsubmit={submit}>
		<div class="flex items-center gap-2">
			<img src="/assets/brand/postmovo-mark.png" alt="" class="size-8 rounded-md" />
			<h1 class="text-lg font-semibold">{mfaToken ? 'Two-step verification' : 'Admin'}</h1>
		</div>
		{#if error}
			<InlineNotice tone="error" message={error} />
		{/if}
		{#if mfaToken}
			{#if typesCode}
				<div class="space-y-2">
					<Label for="code">
						{step === 'totp' ? 'Code from your authenticator app' : 'Recovery code'}
					</Label>
					<Input
						id="code"
						bind:value={code}
						inputmode={step === 'totp' ? 'numeric' : 'text'}
						autocomplete={step === 'totp' ? 'one-time-code' : 'off'}
						required
					/>
				</div>
			{/if}
			<Button type="submit" class="w-full" disabled={busy}>
				{typesCode ? 'Verify' : 'Use your passkey'}
			</Button>
			<div class="flex flex-wrap gap-x-4 gap-y-1">
				{#if step !== 'totp' && methods.includes('totp')}
					<Button variant="link" class="h-9 px-0" onclick={() => showStep('totp')}>
						Use the authenticator app
					</Button>
				{/if}
				{#if step !== 'passkey' && methods.includes('passkey')}
					<Button variant="link" class="h-9 px-0" onclick={() => showStep('passkey')}>
						Use a passkey
					</Button>
				{/if}
				{#if step !== 'recovery_code' && methods.includes('recovery_code')}
					<Button variant="link" class="h-9 px-0" onclick={() => showStep('recovery_code')}>
						Use a recovery code
					</Button>
				{/if}
				<Button variant="link" class="h-9 px-0" onclick={startOver}>Back</Button>
			</div>
		{:else}
			<Button
				variant="outline"
				class="w-full gap-2"
				disabled={busy}
				onclick={() => void run(() => auth.signInWithPasskey())}
			>
				<ThemeIcon role="key" class="size-4" />
				Sign in with a passkey
			</Button>
			<div class="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
				<span class="h-px flex-1 bg-border"></span>or<span class="h-px flex-1 bg-border"></span>
			</div>
			<div class="space-y-2">
				<Label for="email">Email</Label>
				<Input id="email" type="email" bind:value={email} autocomplete="username" required />
			</div>
			<div class="space-y-2">
				<Label for="password">Password</Label>
				<Input
					id="password"
					type="password"
					bind:value={password}
					autocomplete="current-password"
					required
				/>
			</div>
			<Button type="submit" class="w-full" disabled={busy}>Sign in</Button>
		{/if}
	</form>
</main>
