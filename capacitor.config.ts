import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dadumania.app',
  appName: 'Dadu Mania',
  webDir: 'dist',
  backgroundColor: '#10241a',
  plugins: {
    SystemBars: {
      // Edge-to-edge; area status bar / notch ditangani lewat env(safe-area-inset-*) di CSS.
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
      style: 'DARK', // ikon status bar terang untuk latar gelap
    },
  },
};

export default config;
