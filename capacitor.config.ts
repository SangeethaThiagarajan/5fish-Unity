import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'net.globalrecordings.5fishcap',
  appName: '5fish Dev',
  webDir: '.output/public',
  server: {
    iosScheme: 'https',
    androidScheme: 'https',
    allowNavigation: [
      'fivefish.org',
      '*.fivefish.org',
      '*.globalrecordings.net',
      '*.globalrecordingsnet.sharepoint.com',
    ],
  },
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
  },
  // Deep link URL schemes — must start with alphabetic char per RFC1738
  ios: {
    scheme: 'fivefish',
  },
  android: {
    // Intent filter for fivefish:// URLs handled via AndroidManifest.xml
  },
}

export default config
