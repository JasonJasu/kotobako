import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			adapter: adapter(),
			// hooks.server.ts refuses requests from other websites itself. The built-in check needs one fixed address,
			// but Kotobako is opened as localhost and at every address the computer has on the home network.
			csrf: { trustedOrigins: ['*'] }
		})
	]
});
