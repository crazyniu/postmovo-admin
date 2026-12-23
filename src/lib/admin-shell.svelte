<script lang="ts">
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { setMode, userPrefersMode } from 'mode-watcher';
	import * as DropdownMenu from '@openpost/ui/components/dropdown-menu';
	import * as Sidebar from '@openpost/ui/components/sidebar';
	import { ThemeIcon } from '@openpost/ui/themes/icons/index';
	import type { ThemeIconRole } from '@openpost/ui/themes/index';
	import { auth } from '@openpost/web/lib/stores/auth.ts';

	let { children }: { children: Snippet } = $props();

	interface NavItem {
		label: string;
		href: string;
		icon: ThemeIconRole;
	}

	const items: NavItem[] = [
		{ label: 'Overview', href: '/', icon: 'home' },
		{ label: 'Users', href: '/users', icon: 'users' },
		{ label: 'Platform apps', href: '/settings?section=provider-apps', icon: 'key' },
		{ label: 'Settings', href: '/settings', icon: 'settings' },
		{ label: 'Audit log', href: '/audit', icon: 'history' },
		{ label: 'Security', href: '/security', icon: 'security' }
	];

	const modes = [
		{ value: 'light', label: 'Light' },
		{ value: 'dark', label: 'Dark' },
		{ value: 'system', label: 'System' }
	] as const;
	type Mode = (typeof modes)[number]['value'];
	const modeLabel = $derived(
		modes.find((mode) => mode.value === userPrefersMode.current)?.label ?? 'System'
	);

	const current = $derived(page.url.pathname + page.url.search);
	const activeHref = $derived(
		items.find((item) => item.href === current)?.href ??
			items.find((item) => item.href !== '/' && item.href === page.url.pathname)?.href ??
			(page.url.pathname === '/' ? '/' : '')
	);
	const title = $derived(items.find((item) => item.href === activeHref)?.label ?? 'Admin');

	async function signOut() {
		await auth.logout();
		await goto('/login', { replaceState: true });
	}
</script>

<Sidebar.Provider class="max-md:h-auto max-md:min-h-svh">
	<Sidebar.Root collapsible="icon" variant="inset">
		<Sidebar.Header class="p-3">
			<div class="flex items-center gap-2 px-1">
				<img src="/assets/brand/postmovo-mark.png" alt="" class="size-7 rounded-md" />
				<span class="text-sm font-semibold group-data-[collapsible=icon]:hidden">Admin</span>
			</div>
		</Sidebar.Header>
		<Sidebar.Content>
			<Sidebar.Group>
				<Sidebar.Menu>
					{#each items as item (item.href)}
						{@const active = item.href === activeHref}
						<Sidebar.MenuItem>
							<Sidebar.MenuButton isActive={active} tooltipContent={item.label}>
								{#snippet child({ props })}
									<a {...props} href={item.href} aria-current={active ? 'page' : undefined}>
										<ThemeIcon role={item.icon} class="size-4" />
										<span>{item.label}</span>
									</a>
								{/snippet}
							</Sidebar.MenuButton>
						</Sidebar.MenuItem>
					{/each}
				</Sidebar.Menu>
			</Sidebar.Group>
		</Sidebar.Content>
		<Sidebar.Footer class="p-3">
			<div class="truncate px-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
				{$auth.user?.email}
			</div>
			<Sidebar.Menu>
				<Sidebar.MenuItem>
					<DropdownMenu.Root>
						<DropdownMenu.Trigger>
							{#snippet child({ props })}
								<Sidebar.MenuButton {...props} tooltipContent="Appearance">
									<ThemeIcon role="appearance" class="size-4" />
									<span>Appearance: {modeLabel}</span>
								</Sidebar.MenuButton>
							{/snippet}
						</DropdownMenu.Trigger>
						<DropdownMenu.Content side="top" align="start">
							<DropdownMenu.RadioGroup
								value={userPrefersMode.current}
								onValueChange={(value) => setMode(value as Mode)}
							>
								{#each modes as mode (mode.value)}
									<DropdownMenu.RadioItem value={mode.value}>{mode.label}</DropdownMenu.RadioItem>
								{/each}
							</DropdownMenu.RadioGroup>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</Sidebar.MenuItem>
				<Sidebar.MenuItem>
					<Sidebar.MenuButton tooltipContent="Sign out" onclick={signOut}>
						<ThemeIcon role="logout" class="size-4" />
						<span>Sign out</span>
					</Sidebar.MenuButton>
				</Sidebar.MenuItem>
			</Sidebar.Menu>
		</Sidebar.Footer>
	</Sidebar.Root>
	<Sidebar.Inset
		class="md:overflow-hidden md:peer-data-[variant=inset]:border md:peer-data-[variant=inset]:shadow-none"
	>
		<header class="flex h-14 shrink-0 items-center gap-2 border-b px-4">
			<Sidebar.Trigger />
			<h1 data-app-title class="text-base font-semibold">{title}</h1>
		</header>
		<div class="min-h-0 flex-1 md:overflow-y-auto">
			<div class="w-full p-4 sm:p-6">
				{@render children()}
			</div>
		</div>
	</Sidebar.Inset>
</Sidebar.Provider>
