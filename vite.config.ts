import { defineConfig } from 'vite';

export default defineConfig({
  // three.js + cannon-es memang ~650 kB; dimuat lokal dari APK, jadi tidak masalah.
  build: { chunkSizeWarningLimit: 800 },
});
