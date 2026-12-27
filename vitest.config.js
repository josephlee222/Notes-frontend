import { defineConfig } from 'vitest/config';

// Unit tests (npm test). Kept apart from vite.config.js so tests don't load the PWA plugin.
// (testTimeout: some go through hundreds of made-up notes, and a busy machine takes its time over them.)
export default defineConfig({ test: { environment: 'node', include: ['src/**/*.test.js', 'module-sdk/**/*.test.js'], testTimeout: 30_000 } });
