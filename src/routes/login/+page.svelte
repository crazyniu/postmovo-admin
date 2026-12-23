<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Fingerprint from '@lucide/svelte/icons/fingerprint-pattern';
	import { usePasskey } from '#lib/passkey.ts';
	import Field from '#lib/ui/field.svelte';
	import Threads from './threads.svelte';

	let { data, form } = $props();
	const step = $derived(form?.step ?? data.step);
	let busy = $state<'' | 'passkey' | 'form'>('');
	let passkeyError = $state('');
	let shown = $state(false);
	let recovery = $state(false);
	const problem = $derived(passkeyError || form?.error || '');

	async function passkey() {
		busy = 'passkey';
		passkeyError = '';
		try {
			const { next } = await usePasskey<{ next: string }>(`/login/passkey${page.url.search}`);
			await goto(next, { refreshAll: true });
		} catch (error) {
			passkeyError = error instanceof Error ? error.message : 'The passkey did not work.';
		} finally {
			busy = '';
		}
	}
	const submit = () => {
		busy = 'form';
		passkeyError = '';
		return async ({ update }: { update: (options?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			busy = '';
		};
	};
	const main =
		'flex h-12 w-full items-center justify-center gap-2.5 rounded-xl text-[0.95rem] font-semibold transition-colors disabled:opacity-60';
</script>

<svelte:head>
	<title>Sign in | Admin</title>
</svelte:head>

<div
	class="on-night relative isolate grid min-h-dvh grid-rows-[1fr_auto_1fr] justify-items-center overflow-hidden bg-night px-4 py-6 text-night-ink"
>
	<div class="absolute inset-0 -z-10">
		<Threads />
		<!-- A low light behind the box, and quiet corners. -->
		<div
			class="absolute inset-0 bg-[radial-gradient(60rem_36rem_at_50%_50%,rgb(97_43_211/0.34),transparent_70%)]"
		></div>
	</div>

	<main
		class="row-start-2 w-full max-w-[26.5rem] rounded-[1.75rem] border border-[#3a2b5e] bg-[#120b22]/92 px-6 py-8 shadow-[0_0_0_1px_rgb(13_8_24/0.6),0_30px_90px_-10px_rgb(97_43_211/0.55)] backdrop-blur-md sm:px-9 sm:py-10"
	>
		<div class="flex flex-col items-center text-center">
			<img src="/icon.svg" alt="" width="52" height="52" />
			{#if step === 'code'}
				<h1 class="mt-5 text-[1.65rem] font-semibold tracking-[-0.03em]">Enter your code</h1>
				<p class="mt-1.5 text-balance text-night-ink-2">
					{recovery
						? 'Use one of the recovery codes you saved. Each one works once.'
						: 'Open your authenticator app and type the six digits.'}
				</p>
			{:else}
				<h1 class="mt-5 text-[1.65rem] font-semibold tracking-[-0.03em]">Admin</h1>
				<p class="mt-1.5 text-night-ink-2">Sign in to continue</p>
			{/if}
		</div>

		<div>
			{#if step === 'code'}
				<form
					method="POST"
					action="?/code{page.url.search.replace('?', '&')}"
					{@attach enhance(submit)}
					class="mt-7"
				>
					{#key recovery}
						<Field
							night
							label={recovery ? 'Recovery code' : 'Six-digit code'}
							name="code"
							autocomplete="one-time-code"
							inputmode={recovery ? 'text' : 'numeric'}
							maxlength={recovery ? 24 : 7}
							placeholder={recovery ? 'XXXX-XXXX-XXXX-XXXX' : '000000'}
							required
							autofocus
						/>
					{/key}
					{#if problem}<p role="alert" class="mt-4 text-[#ff9d9d]">{problem}</p>{/if}
					<button
						class="{main} mt-6 bg-[#7a48e6] text-white hover:bg-[#8a5af0]"
						disabled={busy !== ''}
					>
						{busy === 'form' ? 'Checking' : 'Sign in'}
					</button>
				</form>
				<form
					method="POST"
					action="?/restart"
					class="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-night-ink-2"
				>
					<button
						type="button"
						class="underline decoration-night-line underline-offset-4 hover:text-night-ink"
						onclick={() => (recovery = !recovery)}
					>
						{recovery ? 'Use the authenticator app' : 'Use a recovery code'}
					</button>
					<button class="underline decoration-night-line underline-offset-4 hover:text-night-ink">
						Start again
					</button>
				</form>
			{:else}
				<button
					type="button"
					class="{main} mt-7 bg-white text-[#1a1130] hover:bg-[#e6dcff]"
					disabled={busy !== ''}
					onclick={passkey}
				>
					<Fingerprint class="size-5" />
					{busy === 'passkey' ? 'Waiting for your device' : 'Sign in with a passkey'}
				</button>
				<div class="my-5 flex text-[0.8rem] items-center gap-4 text-night-ink-2">
					<span class="h-px flex-1 bg-night-line"></span>or<span
						class="h-px flex-1 bg-night-line"
					></span>
				</div>
				<form
					method="POST"
					action="?/password{page.url.search.replace('?', '&')}"
					{@attach enhance(submit)}
					class="space-y-4"
				>
					<Field
						night
						label="Email"
						name="email"
						type="email"
						autocomplete="username"
						value={form?.email ?? ''}
						required
					/>
					<Field
						night
						label="Password"
						name="password"
						type={shown ? 'text' : 'password'}
						autocomplete="current-password"
						required
					>
						{#snippet end()}
							<button
								type="button"
								class="rounded-lg p-2 text-night-ink-2 hover:text-night-ink"
								aria-label={shown ? 'Hide password' : 'Show password'}
								onclick={() => (shown = !shown)}
							>
								{#if shown}<EyeOff class="size-4.5" />{:else}<Eye class="size-4.5" />{/if}
							</button>
						{/snippet}
					</Field>
					{#if problem}<p role="alert" class="text-[#ff9d9d]">{problem}</p>{/if}
					<button
						class="{main} mt-2 bg-[#7a48e6] text-white hover:bg-[#8a5af0]"
						disabled={busy !== ''}
					>
						{busy === 'form' ? 'Checking' : 'Continue'}
					</button>
				</form>
			{/if}
		</div>
	</main>
	<p class="row-start-3 self-end pt-6 text-center text-[0.8rem] text-night-ink-2">
		Authorized people only. Every sign-in is recorded.
	</p>
</div>
