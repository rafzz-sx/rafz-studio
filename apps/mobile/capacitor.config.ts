import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.rafz.studio',
  appName: 'Rafz Studio',
  webDir: 'dist',
  backgroundColor: '#08090C',
  android: {
    allowMixedContent: false,
    backgroundColor: '#08090C',
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#08090C',
      overlaysWebView: false,
    },
  },
};

export default config;
