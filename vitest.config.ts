import { defineConfig } from 'vitest/config';

// Unit tests run against plain TypeScript modules, so they use their own
// config and skip the SvelteKit plugin entirely.
export default defineConfig({
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node'
	}
});
