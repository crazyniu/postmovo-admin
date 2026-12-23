import { checkAll, readHistory } from '#lib/server/checks.ts';
import { loadSystem } from '#lib/server/pages/system.ts';

export async function load() {
	const checking = checkAll();
	const [jobs, checks, history] = await Promise.all([
		// Without the database this page still has to say what is down.
		loadSystem().catch((error: unknown) => {
			console.error('system page', error);
			return null;
		}),
		checking,
		checking.then((checks) => readHistory(checks.map((check) => check.name)))
	]);
	return {
		jobs,
		services: checks.map((check) => ({ ...check, ...history[check.name]! }))
	};
}
