import { checkAll, keepChecks } from '#lib/server/checks.ts';

const pause = (milliseconds: number) =>
	new Promise((resolve) => {
		setTimeout(resolve, milliseconds);
	});

/**
 * Runs every five minutes (`triggers` in wrangler.jsonc). One lost request is no outage, so what
 * fails is asked once more before it is written down.
 */
export async function scheduled(): Promise<void> {
	let checks = await checkAll();
	if (checks.some((check) => !check.ok)) {
		await pause(5000);
		checks = await checkAll();
	}
	await keepChecks(checks);
}
