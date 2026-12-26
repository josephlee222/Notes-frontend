import { defineConfig } from 'vitest/config';

// Unit tests (npm test). Kept apart from vite.config.js so tests don't load the PWA plugin.
export default defineConfig({ test: { environment: 'node', include: ['src/**/*.test.js', 'module-sdk/**/*.test.js'] } });
