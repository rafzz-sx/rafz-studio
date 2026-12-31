import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/core/__tests__/semver.test.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node20',
  outDir: 'dist-test',
  clean: true,
  removeNodeProtocol: false,
  external: ['node:test', 'node:assert/strict'],
});
