import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
	// `vite dev` runs the pages in Node, which needs the driver's Node half.
	resolve:
		command === 'serve'
			? {
					alias: {
						postgres: fileURLToPath(
							new URL('./node_modules/postgres/src/index.js', import.meta.url)
						)
					}
				}
			: {},
	plugins: [
		tailwindcss(),
		sveltekit({
			dynamicCompileOptions: ({ filename }) =>
				filename.includes('node_modules') ? undefined : { runes: true },
			adapter: adapter(),
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					'style-src': ['self', 'unsafe-inline'],
					// Profile pictures live with the networks and on the app's storage.
					'img-src': ['self', 'data:', 'https:'],
					'frame-ancestors': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'object-src': ['none']
				}
			}
		})
	],
	// Small fonts would become data: addresses, which the policy above blocks.
	build: { assetsInlineLimit: 0 },
	ssr: { noExternal: ['bits-ui'] }
}));
