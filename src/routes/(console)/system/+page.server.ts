import { checkAddresses, loadSystem } from '#lib/server/pages/system.ts';

export async function load() {
	const [system, watched] = await Promise.all([loadSystem(), checkAddresses()]);
	return { ...system, watched };
}
