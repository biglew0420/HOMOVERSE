import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@sweep': path.resolve(__dirname, '../packages/sweepstakes-core/src/index.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', '../packages/sweepstakes-core/src/**/*.test.ts', '../api/**/*.test.js', '../server/**/*.test.js'],
  },
});
