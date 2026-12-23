<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import Activity from '@lucide/svelte/icons/scroll-text';
	import CreditCard from '@lucide/svelte/icons/credit-card';
	import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
	import LogOut from '@lucide/svelte/icons/log-out';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import Check from '@lucide/svelte/icons/check';
	import Menu from '@lucide/svelte/icons/menu';
	import Monitor from '@lucide/svelte/icons/monitor';
	import Moon from '@lucide/svelte/icons/moon';
	import Radio from '@lucide/svelte/icons/radio-tower';
	import Send from '@lucide/svelte/icons/send';
	import Server from '@lucide/svelte/icons/server';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Sun from '@lucide/svelte/icons/sun';
	import Users from '@lucide/svelte/icons/users';
	import X from '@lucide/svelte/icons/x';
	import Avatar from '#lib/ui/avatar.svelte';
	import { DropdownMenu } from 'bits-ui';
	import { provideClock } from '#lib/format.ts';

	let { data, children } = $props();
	// The time zone is a setting of the Worker and never changes while the page is open.
	// svelte-ignore state_referenced_locally
	provideClock(data.timeZone);

	/** Pages that belong together stand together. */
	const groups = [
		[{ href: '/', label: 'Overview', icon: LayoutDashboard }],
		[
			{ href: '/customers', label: 'Customers', icon: Users },
			{ href: '/billing', label: 'Billing', icon: CreditCard }
		],
		[
			{ href: '/deliveries', label: 'Deliveries', icon: Send },
			{ href: '/channels', label: 'Channels', icon: Radio }
		],
		[
			{ href: '/system', label: 'System', icon: Server },
			{ href: '/activity', label: 'Activity', icon: Activity }
		]
	];
	const isHere = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	let open = $state(false);
	afterNavigate(() => (open = false));

	let theme = $state('system');
	$effect(() => {
		try {
			theme = localStorage.getItem('theme') ?? 'system';
		} catch {
			// Without storage the page follows the computer.
		}
	});
	function chooseTheme(choice: string) {
		theme = choice;
		try {
			if (choice === 'system') localStorage.removeItem('theme');
			else localStorage.setItem('theme', choice);
		} catch {
			return;
		}
		dispatchEvent(new Event('themechange'));
	}
	const themes = [
		{ value: 'light', label: 'Light', icon: Sun },
		{ value: 'dark', label: 'Dark', icon: Moon },
		{ value: 'system', label: 'Like the computer', icon: Monitor }
	];
	let signOut: HTMLFormElement;
	const row =
		'flex h-10 items-center gap-3 rounded-lg px-3 text-[0.9rem] text-night-ink-2 transition-colors hover:bg-night-2 hover:text-night-ink';
	const entry =
		'flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none select-none data-highlighted:bg-sunken';
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && (open = false)} />

{#if navigating.to}
	<div
		class="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden"
		role="progressbar"
		aria-label="Loading"
	>
		<div class="loading h-full w-1/3 bg-brand"></div>
	</div>
{/if}

<div class="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
	<div
		class="on-night sticky top-0 z-30 flex h-14 items-center gap-3 bg-night px-4 text-night-ink lg:hidden"
	>
		<button
			type="button"
			class="rounded-md p-2"
			aria-label={open ? 'Close the menu' : 'Open the menu'}
			aria-expanded={open}
			onclick={() => (open = !open)}
		>
			{#if open}<X class="size-5" />{:else}<Menu class="size-5" />{/if}
		</button>
		<img src="/icon.svg" alt="" width="26" height="26" />
		<span class="font-display font-semibold">Admin</span>
	</div>
	{#if open}
		<button
			type="button"
			class="fixed inset-0 top-14 z-20 bg-night/60 lg:hidden"
			aria-label="Close the menu"
			onclick={() => (open = false)}
		></button>
	{/if}

	<aside
		class="on-night fixed inset-y-0 start-0 top-14 z-30 flex w-60 flex-col border-e border-night-2 bg-night px-3 pb-4 text-night-ink max-lg:transition-[translate,visibility] lg:sticky lg:top-0 lg:h-dvh {open
			? ''
			: 'max-lg:invisible max-lg:-translate-x-full'}"
	>
		<a href="/" class="mx-1 my-5 hidden items-center gap-2.5 rounded-lg px-2 lg:flex">
			<img src="/icon.svg" alt="" width="30" height="30" />
			<span class="font-display text-[1.05rem] font-semibold tracking-tight">Admin</span>
		</a>
		<nav aria-label="Pages" class="flex-1 space-y-5 overflow-y-auto max-lg:pt-3">
			{#each groups as pages, index (index)}
				<div class="space-y-0.5">
					{#each pages as item (item.href)}
						{const here = $derived(isHere(item.href))}
						<a
							href={item.href}
							aria-current={here ? 'page' : undefined}
							class="{row} {here ? 'bg-[#612bd3]! font-medium text-white!' : ''}"
						>
							<item.icon class="size-4.5 shrink-0" />{item.label}
						</a>
					{/each}
				</div>
			{/each}
		</nav>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				aria-label="Your account: {data.admin.email}"
				class="flex w-full items-center gap-2.5 rounded-xl p-2 text-start transition-colors hover:bg-night-2 data-[state=open]:bg-night-2 {isHere(
					'/account'
				)
					? 'bg-night-2'
					: ''}"
			>
				<Avatar name={data.admin.name || data.admin.email} size={34} night />
				<span class="min-w-0 flex-1 text-[0.8rem] leading-tight">
					<span class="block truncate font-medium text-night-ink">
						{data.admin.name || data.admin.email.split('@')[0]}
					</span>
					<span class="mt-0.5 block truncate text-night-ink-2">{data.admin.email}</span>
				</span>
				<ChevronsUpDown class="size-4 shrink-0 text-night-ink-2" />
			</DropdownMenu.Trigger>
			<DropdownMenu.Portal>
				<DropdownMenu.Content
					side="top"
					align="start"
					sideOffset={8}
					class="pop z-50 w-[max(var(--bits-dropdown-menu-anchor-width),13.5rem)] rounded-xl border border-line bg-pop p-1.5 shadow-pop outline-none"
				>
					<DropdownMenu.Item class={entry} textValue="Your sign-in">
						{#snippet child({ props })}
							<a href="/account" {...props}>
								<ShieldCheck class="size-4 text-ink-3" />Your sign-in
							</a>
						{/snippet}
					</DropdownMenu.Item>
					<DropdownMenu.Separator class="mx-1 my-1.5 h-px bg-line" />
					<DropdownMenu.RadioGroup value={theme} onValueChange={chooseTheme} aria-label="Colors">
						{#each themes as option (option.value)}
							<DropdownMenu.RadioItem value={option.value} class={entry} closeOnSelect={false}>
								{#snippet children({ checked })}
									<option.icon class="size-4 text-ink-3" />
									<span class="flex-1">{option.label}</span>
									{#if checked}<Check class="size-4 text-brand-text" />{/if}
								{/snippet}
							</DropdownMenu.RadioItem>
						{/each}
					</DropdownMenu.RadioGroup>
					<DropdownMenu.Separator class="mx-1 my-1.5 h-px bg-line" />
					<DropdownMenu.Item class={entry} onSelect={() => signOut.requestSubmit()}>
						<LogOut class="size-4 text-ink-3" />Sign out
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Portal>
		</DropdownMenu.Root>
		<form method="POST" action="/sign-out" bind:this={signOut} hidden></form>
	</aside>

	<main class="mx-auto w-full max-w-[84rem] min-w-0 px-4 py-6 sm:px-8 lg:py-8">
		{@render children()}
	</main>
</div>

<style>
	.loading {
		animation: slide 1.1s ease-in-out infinite;
	}
	@keyframes slide {
		from {
			transform: translateX(-100%);
		}
		to {
			transform: translateX(400%);
		}
	}
</style>
