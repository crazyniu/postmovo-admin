<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import Activity from '@lucide/svelte/icons/scroll-text';
	import CreditCard from '@lucide/svelte/icons/credit-card';
	import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Menu from '@lucide/svelte/icons/menu';
	import Moon from '@lucide/svelte/icons/moon';
	import Radio from '@lucide/svelte/icons/radio-tower';
	import Send from '@lucide/svelte/icons/send';
	import Server from '@lucide/svelte/icons/server';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Sun from '@lucide/svelte/icons/sun';
	import Users from '@lucide/svelte/icons/users';
	import X from '@lucide/svelte/icons/x';
	import { provideClock } from '#lib/format.ts';

	let { data, children } = $props();
	// The time zone is a setting of the Worker and never changes while the page is open.
	// svelte-ignore state_referenced_locally
	provideClock(data.timeZone);

	const pages = [
		{ href: '/', label: 'Overview', icon: LayoutDashboard },
		{ href: '/customers', label: 'Customers', icon: Users },
		{ href: '/billing', label: 'Billing', icon: CreditCard },
		{ href: '/deliveries', label: 'Deliveries', icon: Send },
		{ href: '/channels', label: 'Channels', icon: Radio },
		{ href: '/system', label: 'System', icon: Server },
		{ href: '/activity', label: 'Activity', icon: Activity }
	];
	const isHere = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	let open = $state(false);
	afterNavigate(() => (open = false));

	function switchTheme() {
		const dark = !document.documentElement.classList.contains('dark');
		try {
			localStorage.setItem('theme', dark ? 'dark' : 'light');
		} catch {
			document.documentElement.classList.toggle('dark', dark);
			return;
		}
		dispatchEvent(new Event('themechange'));
	}
	const row =
		'flex h-10 items-center gap-3 rounded-lg px-3 text-[0.9rem] text-night-ink-2 transition-colors hover:bg-night-2 hover:text-night-ink';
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
		<span class="font-display font-semibold">PostMovo Admin</span>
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
			<span class="font-display text-[1.05rem] font-semibold tracking-tight">PostMovo Admin</span>
		</a>
		<nav aria-label="Pages" class="flex-1 space-y-0.5 overflow-y-auto max-lg:pt-3">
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
		</nav>
		<div class="space-y-0.5 border-t border-night-line pt-3">
			<a
				href="/account"
				aria-current={isHere('/account') ? 'page' : undefined}
				class="{row} {isHere('/account') ? 'bg-[#612bd3]! font-medium text-white!' : ''}"
			>
				<ShieldCheck class="size-4.5 shrink-0" />Your sign-in
			</a>
			<button type="button" class="{row} w-full" onclick={switchTheme}>
				<Moon class="size-4.5 shrink-0 dark:hidden" /><Sun
					class="hidden size-4.5 shrink-0 dark:block"
				/>
				<span class="dark:hidden">Dark mode</span><span class="hidden dark:inline">Light mode</span>
			</button>
			<form method="POST" action="/sign-out">
				<button class="{row} w-full"><LogOut class="size-4.5 shrink-0" />Sign out</button>
			</form>
			<p class="truncate px-3 pt-2 text-xs text-night-ink-2" title={data.admin.email}>
				{data.admin.email}
			</p>
		</div>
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
