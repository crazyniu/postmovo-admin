/**
 * Runs after `vite build`. SvelteKit's Worker only answers requests; this puts an entry in front of
 * it that also has the scheduled check from src/cron.ts. Wrangler uploads the files as they are, so
 * the check is bundled here.
 */
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const folder = new URL('../.svelte-kit/cloudflare/worker/', import.meta.url);
await build({
	configFile: false,
	logLevel: 'error',
	resolve: { conditions: ['workerd', 'worker', 'import', 'default'] },
	ssr: {
		target: 'webworker',
		noExternal: true,
		resolve: { conditions: ['workerd', 'worker', 'import', 'default'] }
	},
	build: {
		ssr: fileURLToPath(new URL('../src/cron.ts', import.meta.url)),
		outDir: fileURLToPath(new URL('cron/', folder)),
		rolldownOptions: {
			external: [/^cloudflare:/, /^node:/],
			output: { entryFileNames: 'cron.js' }
		}
	}
});

const settings = Bun.file(new URL('wrangler.json', folder));
const config = await settings.json();
await Bun.write(
	new URL('entry.js', folder),
	`import worker from './index.js';
import { scheduled } from './cron/cron.js';

export default { ...worker, scheduled };
`
);
await Bun.write(settings, JSON.stringify({ ...config, main: 'entry.js' }, null, 2));
