<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { Button } from '@openpost/ui/components/button';
	import { Input } from '@openpost/ui/components/input';
	import { Label } from '@openpost/ui/components/label';
	import { get } from 'svelte/store';
	import { auth } from '@openpost/web/lib/stores/auth.ts';
	import InlineNotice from '@openpost/web/lib/components/inline-notice.svelte';

	let email = $state('');
	let password = $state('');
	let code = $state('');
	let mfaToken = $state('');
	let error = $state('');
	let busy = $state(false);

	function destination() {
		const next = page.url.searchParams.get('next') ?? '/';
		// Only same-site paths: never follow an absolute or protocol-relative URL.
		return next.startsWith('/') && !next.startsWith('//') ? next : '/';
	}

	async function finish(result: Awaited<ReturnType<typeof auth.login>>) {
		if (result.success) {
			// Customers have no business here: end the session they just opened.
			if (!get(auth).user?.is_admin) {
				await auth.logout();
				mfaToken = '';
				error = 'This account is not an instance admin.';
				return;
			}
			await goto(destination(), { replaceState: true });
			return;
		}
		if (result.requiresMfa && result.mfaToken) {
			if (!result.mfaMethods?.includes('totp')) {
				error = 'This account signs in with a passkey only. Add an authenticator app to use the admin console.';
				return;
			}
			mfaToken = result.mfaToken;
			return;
		}
		if (result.requiresEmailVerification) {
			error = 'Verify this account’s email address in the app first.';
			return;
		}
		error = result.error ?? 'Sign-in failed.';
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		try {
			await finish(
				mfaToken ? await auth.verifyTOTP(mfaToken, code.trim()) : await auth.login(email.trim(), password)
			);
		} finally {
			busy = false;
		}
	}
</script>

<main class="flex min-h-dvh items-center justify-center p-6">
	<form class="w-full max-w-sm space-y-5" onsubmit={submit}>
		<div class="flex items-center gap-2">
			<img src="/postmovo-mark.png" alt="" class="size-8 rounded-md" />
			<h1 class="text-lg font-semibold">PostMovo Admin</h1>
		</div>
		{#if error}
			<InlineNotice tone="error" message={error} />
		{/if}
		{#if mfaToken}
			<div class="space-y-2">
				<Label for="code">Authenticator code</Label>
				<Input
					id="code"
					bind:value={code}
					inputmode="numeric"
					autocomplete="one-time-code"
					required
				/>
			</div>
		{:else}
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
		{/if}
		<Button type="submit" class="w-full" disabled={busy}>
			{mfaToken ? 'Verify' : 'Sign in'}
		</Button>
	</form>
</main>
