<script lang="ts">
	import Tabs from './tabs.svelte';
</script>

<Tabs
	label="Period"
	name="days"
	fallback="30"
	options={[
		{ value: '7', label: '7 days' },
		{ value: '30', label: '30 days' },
		{ value: '90', label: '90 days' }
	]}
/>
