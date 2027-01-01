import { defineConfig } from 'vitest/config';
import { kitPlugin } from './module-sdk/build.mjs';

// Unit tests (npm test). Kept apart from vite.config.js so tests don't load the PWA plugin.
// ("*.test.js" is for a module's folder elsewhere: npx vitest run --dir ../my-module)
// (testTimeout: some go through hundreds of made-up notes, and a busy machine takes its time over them.)
export default defineConfig({
  plugins: [kitPlugin()],
  test: { environment: 'node', include: ['src/**/*.test.js', 'module-sdk/**/*.test.js', '*.test.js'], testTimeout: 30_000 },
});
