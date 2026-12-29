import { defineConfig } from 'vitest/config';

// Its own config, so the runner does not pick up the one at the top of the repository.
export default defineConfig({ test: { include: ['test/**/*.test.ts'] } });
