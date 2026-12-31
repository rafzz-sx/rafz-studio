import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@rafz/shared/ui': path.resolve(__dirname, '../../packages/shared/src/ui/index.ts'),
      '@rafz/shared/styles.css': path.resolve(__dirname, '../../packages/shared/src/styles/tokens.css'),
      '@rafz/shared': path.resolve(__dirname, '../../packages/shared/src/core/index.ts'),
    },
  },
  server: {
    port: 5174,
    host: true,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
