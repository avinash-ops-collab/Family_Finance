/**
 * Capacitor Configuration for Family Finance Android Packaging.
 * After installing @capacitor/core, @capacitor/cli, and @capacitor/android,
 * run: npm run build && npx cap sync android
 */
const config = {
  appId: 'in.familyfinance.app',
  appName: 'Family Finance',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#0A1E3F',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    StatusBar: {
      backgroundColor: '#0A1E3F',
      style: 'DARK',
      overlaysWebView: false,
    },
  },
};

export default config;
