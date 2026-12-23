<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Fingerprint from '@lucide/svelte/icons/fingerprint-pattern';
	import { usePasskey } from '#lib/passkey.ts';
	import Field from '#lib/ui/field.svelte';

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
	<title>Sign in | PostMovo Admin</title>
</svelte:head>

<div class="on-night relative isolate min-h-dvh overflow-hidden bg-night text-night-ink">
	<picture class="absolute inset-0 -z-10">
		<source media="(max-width: 700px)" srcset="/art/sign-in-small.webp" />
		<img
			src="/art/sign-in.webp"
			alt=""
			class="size-full object-cover object-[70%_60%] max-lg:opacity-45"
			fetchpriority="high"
		/>
	</picture>
	<!-- Keeps the form on calm ground however the picture is cropped. -->
	<div
		class="absolute inset-y-0 start-0 -z-10 w-full bg-linear-to-t from-night via-night/85 to-night/40 lg:w-[46rem] lg:bg-linear-to-r lg:from-night lg:via-night/90 lg:to-transparent"
	></div>

	<main
		class="flex min-h-dvh w-full max-w-[34rem] flex-col justify-between px-6 py-8 sm:px-12 lg:ps-20 xl:ps-28"
	>
		<a href="/login" class="flex items-center gap-3 self-start rounded-lg">
			<img src="/icon.svg" alt="" width="36" height="36" />
			<span class="font-display text-lg font-semibold tracking-tight">PostMovo Admin</span>
		</a>

		<div class="py-12">
			{#if step === 'code'}
				<h1 class="text-4xl font-semibold tracking-[-0.03em]">Enter your code</h1>
				<p class="mt-3 text-[0.95rem] text-night-ink-2">
					{recovery
						? 'Use one of the recovery codes you saved. Each one works once.'
						: 'Open your authenticator app and type the six digits.'}
				</p>
				<form
					method="POST"
					action="?/code{page.url.search.replace('?', '&')}"
					{@attach enhance(submit)}
					class="mt-9"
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
					class="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-night-ink-2"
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
				<h1 class="text-4xl font-semibold tracking-[-0.03em]">Sign in</h1>
				<p class="mt-3 text-[0.95rem] text-night-ink-2">
					Customers, plans, deliveries and the health of PostMovo.
				</p>
				<button
					type="button"
					class="{main} mt-9 bg-white text-[#1a1130] hover:bg-[#e6dcff]"
					disabled={busy !== ''}
					onclick={passkey}
				>
					<Fingerprint class="size-5" />
					{busy === 'passkey' ? 'Waiting for your device' : 'Sign in with a passkey'}
				</button>
				<div class="my-7 flex items-center gap-4 text-night-ink-2">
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

		<p class="text-[0.8rem] text-night-ink-2">
			For the PostMovo team only. Every sign-in is recorded.
		</p>
	</main>
</div>
