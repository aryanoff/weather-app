import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aryan.weathernow',
  appName: 'Weather Now',
  webDir: 'dist/weather-now/browser',
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_weather_now',
      iconColor: '#5D63FF',
      sound: 'notification.ogg',
    },
  },
};

export default config;
