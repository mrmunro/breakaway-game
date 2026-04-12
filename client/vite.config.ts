import { createRequire } from 'node:module';
import { defineConfig } from 'vite';

const require = createRequire(import.meta.url);
const phaserEsm = require.resolve('phaser/dist/phaser.esm.js');

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 2000,
  },
  resolve: {
    alias: {
      // ESM bundle has named exports only — no default; avoids Vite loading phaser.js (UMD) by mistake
      phaser: phaserEsm,
    },
  },
  optimizeDeps: {
    include: ['phaser'],
  },
  server: {
    port: 5173,
  },
});
