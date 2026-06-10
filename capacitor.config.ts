import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'boston.trainkid.wv',
  appName: 'Train Kid',
  server: {
    url: 'https://trainkid.boston',
  },
  android: {
    // Keep web content below the status bar (Android 15 edge-to-edge).
    adjustMarginsForEdgeToEdge: 'force',
  },
};

export default config;
