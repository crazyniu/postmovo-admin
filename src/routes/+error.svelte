<script lang="ts">
	import { page } from '$app/state';
	import Button from '#lib/ui/button.svelte';
</script>

<svelte:head>
	<title>{page.status} | PostMovo Admin</title>
</svelte:head>

<main class="grid min-h-dvh place-items-center p-6 text-center">
	<div>
		<p class="font-display text-5xl font-semibold tracking-tight text-brand-text">{page.status}</p>
		<h1 class="mt-3 text-xl">{page.error?.message}</h1>
		{#if page.error?.id}
			<p class="mt-1 text-ink-3">The log has the details under {page.error.id}.</p>
		{/if}
		<div class="mt-6 flex justify-center gap-2">
			<Button onclick={() => location.reload()}>Try again</Button>
			<Button look="primary" href="/">Go to Overview</Button>
		</div>
	</div>
</main>
