import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, searchForWorkspaceRoot } from 'vite';

// The admin console is a static single-page app. It reuses the web app's admin
// components through @openpost/web/lib/* and resolves every dependency from the
// PostMovo checkout it sits in, so it has no install of its own.
const backend = process.env.POSTMOVO_ADMIN_BACKEND ?? 'http://127.0.0.1:18080';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			dynamicCompileOptions: ({ filename }) =>
				filename.includes('node_modules') ? undefined : { runes: true },
			adapter: adapter({ pages: 'build', assets: 'build', fallback: 'index.html', strict: true })
		})
	],
	define: {
		'import.meta.env.VITE_APP_MODE': JSON.stringify('web')
	},
	server: {
		fs: { allow: [searchForWorkspaceRoot(process.cwd())] },
		// Same-origin like production: the browser only ever talks to the admin host.
		proxy: {
			'/api': { target: backend, changeOrigin: false, timeout: 120_000, proxyTimeout: 120_000 },
			'^/media/[^/]+': { target: backend },
			'^/avatars/[^/]+': { target: backend }
		}
	},
	ssr: { noExternal: ['bits-ui'] }
});
