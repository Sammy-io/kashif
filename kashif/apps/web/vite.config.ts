import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** `--mode single` packs everything, fonts included, into one HTML file that opens without internet. */
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), tailwind(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  resolve: { alias: { '@kashif/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)) } },
  server: { fs: { allow: ['../..'] } },
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 1500 },
}));
