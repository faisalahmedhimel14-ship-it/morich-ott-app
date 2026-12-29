import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.insasoft.morichott',
  appName: 'Morich OTT',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
    backgroundColor: '#07070a',
  },
  server: {
    url: 'https://morichott.insatelbd.com/home',
    androidScheme: 'https',
    cleartext: true,
    allowNavigation: ['morichott.insatelbd.com', '*.insatelbd.com', '192.168.*', '10.*'],
  },
  plugins: {
    CapacitorHttp: { enabled: true },
  },
};

export default config;
