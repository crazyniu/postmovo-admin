<script lang="ts">
	import './layout.css';
	import { onMount, type Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { ModeWatcher } from 'mode-watcher';
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import * as Tooltip from '@openpost/ui/components/tooltip';
	import { Toaster } from '@openpost/ui/components/sonner';
	import { Button } from '@openpost/ui/components/button';
	import { auth } from '@openpost/web/lib/stores/auth.ts';
	import { workspaceCtx } from '@openpost/web/lib/stores/workspace.svelte.ts';
	import ThemeAppShell from '@openpost/web/lib/components/themes/theme-app-shell.svelte';
	import { queryClient } from '@openpost/web/lib/query/client.ts';
	import AppLoading from '@openpost/web/lib/components/app-loading.svelte';
	import InlineNotice from '@openpost/web/lib/components/inline-notice.svelte';
	import { provideAdminUiMessages } from '#lib/ui-messages.ts';
	import AdminShell from '#lib/admin-shell.svelte';
	import TwoStepGate from '#lib/two-step-gate.svelte';

	let { children }: { children: Snippet } = $props();

	provideAdminUiMessages();

	const onLogin = $derived(page.url.pathname === '/login');
	// Theme Studio and its editor are full pages with their own header, as in the app.
	const fullPage = $derived(page.url.pathname.startsWith('/themes'));
	const isAdmin = $derived($auth.isAuthenticated && Boolean($auth.user?.is_admin));

	// Themes belong to the admin's current workspace, which also skins this console.
	$effect(() => {
		if (isAdmin) void workspaceCtx.initialize();
	});

	onMount(() => {
		void auth.initialize({ optional: true });
	});

	$effect(() => {
		if ($auth.isLoading) return;
		if (!$auth.isAuthenticated && !onLogin) {
			const next = page.url.pathname + page.url.search;
			void goto(next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`, {
				replaceState: true
			});
		}
		if ($auth.isAuthenticated && $auth.user?.is_admin && onLogin) {
			void goto('/', { replaceState: true });
		}
	});
</script>

<svelte:head>
	<title>Admin</title>
</svelte:head>

<ModeWatcher />
<QueryClientProvider client={queryClient}>
	<ThemeAppShell />
	<Tooltip.Provider>
		{#if onLogin}
			{@render children()}
		{:else if $auth.isLoading || !$auth.isAuthenticated}
			<AppLoading />
		{:else if !$auth.user?.is_admin}
			<main class="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
				<InlineNotice
					tone="error"
					message="This account is not an instance admin. Sign in with the admin account."
				/>
				<Button
					variant="outline"
					onclick={async () => {
						await auth.logout();
						await goto('/login', { replaceState: true });
					}}>Sign out</Button
				>
			</main>
		{:else}
			<TwoStepGate>
				{#if fullPage}
					{@render children()}
				{:else}
					<AdminShell>
						{@render children()}
					</AdminShell>
				{/if}
			</TwoStepGate>
		{/if}
	</Tooltip.Provider>
</QueryClientProvider>
<Toaster />
