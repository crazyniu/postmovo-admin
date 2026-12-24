<script lang="ts">
	import { money, number } from '#lib/format.ts';
	import { STORE_NAMES, STORES, type Store } from '#lib/plans.ts';

	/** Where customers pay: on the website or in a phone's store. */
	let { stores }: { stores: Record<Store, { customers: number; revenue: number }> } = $props();
	const phone = $derived(stores.app_store.customers + stores.google_play.customers > 0);
</script>

<ul class="divide-y divide-line">
	{#each STORES as store (store)}
		<li class="flex items-baseline gap-3 py-2.5 first:pt-0 last:pb-0">
			<span class="min-w-0 flex-1 truncate">{STORE_NAMES[store]}</span>
			<span class="shrink-0 text-[0.8rem] text-ink-3">
				{stores[store].customers ? `${number(stores[store].customers)} paying` : 'Nobody yet'}
			</span>
			<span class="min-w-10 text-end font-medium tabular-nums">{money(stores[store].revenue)}</span>
		</li>
	{/each}
</ul>
{#if phone}
	<div class="mt-auto pt-3">
		<p class="border-t border-line pt-3 text-[0.8rem] text-ink-3">
			A month, before Apple and Google take their share
		</p>
	</div>
{/if}
