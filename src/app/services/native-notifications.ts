import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import type { Channel, LocalNotificationSchema } from '@capacitor/local-notifications';
import { AirQuality } from './air-quality';
import { Location } from './location';
import { Weather } from './weather';
import { formatNumber, formatWindSpeed, temperatureUnitLabel } from '../utils/weather.utils';

export type NativeNotifPermission = 'prompt' | 'granted' | 'denied' | 'unsupported';

const SHARED_SOUND = 'notification.ogg';

export const WEATHER_NOTIFICATION_CHANNELS: readonly Channel[] = [
  {
    id: 'weather_rain_v1',
    name: 'Rain Alerts',
    description: 'Model-based rain chance alerts for your active location.',
    importance: 4,
    sound: SHARED_SOUND,
    vibration: true,
    visibility: 1,
  },
  {
    id: 'weather_uv_v1',
    name: 'UV Index Alerts',
    description: 'High peak UV reminders from daily forecast data.',
    importance: 3,
    sound: SHARED_SOUND,
    vibration: true,
    visibility: 1,
  },
  {
    id: 'weather_insights_v1',
    name: 'Forecast Insights',
    description: 'Wind gusts, elevated AQI, and notable temperature shifts.',
    importance: 3,
    sound: SHARED_SOUND,
    vibration: true,
    visibility: 1,
  },
  {
    id: 'weather_daily_v1',
    name: 'Daily Weather Digest',
    description: 'Scheduled daily summary from cached Open-Meteo forecast.',
    importance: 3,
    sound: SHARED_SOUND,
    vibration: false,
    visibility: 1,
  },
  {
    id: 'weather_thunder_v1',
    name: 'Thunderstorm Alerts',
    description: 'Model-based storm alerts (not official government warnings).',
    importance: 4,
    sound: SHARED_SOUND,
    vibration: true,
    visibility: 1,
  },
  {
    id: 'weather_severe_v1',
    name: 'Severe Weather Warnings',
    description: 'Reserved for future official severe-weather push feeds.',
    importance: 5,
    sound: SHARED_SOUND,
    vibration: true,
    visibility: 1,
  },
];

// Deterministic IDs so re-scheduling cleanly replaces prior alerts without duplicates.
const NOTIF_IDS = {
  rain: 1001,
  uv: 1002,
  wind: 1003,
  aqi: 1004,
  temp: 1005,
  thunder: 1006,
  daily: 1010,
  test: 1099,
} as const;

const ALL_MANAGED_IDS = Object.values(NOTIF_IDS);

@Injectable({ providedIn: 'root' })
export class NativeNotifications {
  private readonly weather = inject(Weather);
  private readonly air = inject(AirQuality);
  private readonly location = inject(Location);
  private readonly router = inject(Router);

  readonly isNative = Capacitor.isNativePlatform();
  readonly permission = signal<NativeNotifPermission>(this.isNative ? 'prompt' : 'unsupported');
  readonly statusMessage = signal('');
  readonly scheduledCount = signal(0);
  readonly ready = computed(() => this.isNative && this.permission() === 'granted');

  private initialized = false;
  private channelsReady = false;
  private lastScheduleSignature = '';
  private pluginPromise: Promise<{
    plugin: typeof import('@capacitor/local-notifications').LocalNotifications;
  }> | null = null;

  constructor() {
    if (!this.isNative) return;
    void this.initialize();

    effect(() => {
      const enabled = this.weather.notifications();
      const granted = this.permission() === 'granted';
      const today = this.weather.dailyForecast()[0];
      const tomorrow = this.weather.dailyForecast()[1];
      const aqi = this.air.current()?.us_aqi ?? null;
      const loc = this.location.locationLabel();
      const unit = this.weather.temperatureUnit();
      const windUnit = this.weather.windUnit();

      if (!granted || !this.channelsReady) return;
      if (!enabled) {
        this.lastScheduleSignature = '';
        void this.cancelWeatherSchedules();
        return;
      }
      if (!today) return;

      const sig = `${loc}|${today.time}|${today.precipitation_probability_max}|${today.uv_index_max}|${today.wind_gusts_10m_max}|${today.weather_code}|${tomorrow?.temperature_2m_max}|${aqi}|${unit}|${windUnit}`;
      if (sig === this.lastScheduleSignature) return;
      this.lastScheduleSignature = sig;
      untracked(() => void this.syncLocalSchedules());
    });
  }

  private async getPlugin() {
    if (!this.pluginPromise) {
      this.pluginPromise = import('@capacitor/local-notifications').then((m) => ({
        plugin: m.LocalNotifications,
      }));
    }
    return this.pluginPromise;
  }

  private async initialize(): Promise<void> {
    if (this.initialized || !this.isNative) return;
    this.initialized = true;
    try {
      const { plugin: LocalNotifications } = await this.getPlugin();
      await this.ensureChannels();
      await this.refreshPermission();

      await LocalNotifications.addListener('localNotificationReceived', () => {
        // App is foregrounded; in-app NotificationCenter already displays live insights.
      });

      await LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
        const route = action.notification.extra?.['route'];
        if (typeof route === 'string' && route.startsWith('/')) {
          void this.router.navigateByUrl(route);
        }
      });
    } catch {
      this.statusMessage.set('Local notification setup is unavailable on this device.');
    }
  }

  async ensureChannels(): Promise<void> {
    if (!this.isNative || this.channelsReady) return;
    const { plugin: LocalNotifications } = await this.getPlugin();
    for (const channel of WEATHER_NOTIFICATION_CHANNELS) {
      try {
        await LocalNotifications.createChannel(channel);
      } catch (err) {
        console.warn('[WeatherNow] Failed to ensure channel', channel.id, err);
      }
    }
    this.channelsReady = true;
  }

  async refreshPermission(): Promise<NativeNotifPermission> {
    if (!this.isNative) return 'unsupported';
    try {
      const { plugin: LocalNotifications } = await this.getPlugin();
      const status = await LocalNotifications.checkPermissions();
      const mapped: NativeNotifPermission =
        status.display === 'granted'
          ? 'granted'
          : status.display === 'denied'
            ? 'denied'
            : 'prompt';
      this.permission.set(mapped);
      return mapped;
    } catch {
      this.permission.set('unsupported');
      return 'unsupported';
    }
  }

  /** Must be called only from an explicit user action (Settings toggle or opt-in button). */
  async requestPermissionAndEnable(): Promise<boolean> {
    this.weather.setPreference('notifications', true);
    if (!this.isNative) {
      this.statusMessage.set('In-app forecast insights enabled.');
      return true;
    }
    try {
      await this.ensureChannels();
      const { plugin: LocalNotifications } = await this.getPlugin();
      const status = await LocalNotifications.requestPermissions();
      if (status.display === 'granted') {
        this.permission.set('granted');
        this.statusMessage.set('Local weather alerts enabled with Weather Now notification sound.');
        this.lastScheduleSignature = '';
        await this.syncLocalSchedules();
        return true;
      }
      this.permission.set('denied');
      this.statusMessage.set(
        'Notification permission denied. In-app alerts remain active inside Weather Now.',
      );
      return false;
    } catch {
      this.statusMessage.set('Could not request notification permission. In-app alerts remain active.');
      return false;
    }
  }

  async disableNotifications(): Promise<void> {
    this.weather.setPreference('notifications', false);
    this.lastScheduleSignature = '';
    if (this.isNative) {
      await this.cancelWeatherSchedules();
      this.statusMessage.set('Scheduled local alerts paused.');
    }
  }

  async cancelWeatherSchedules(): Promise<void> {
    if (!this.isNative) return;
    try {
      const { plugin: LocalNotifications } = await this.getPlugin();
      await LocalNotifications.cancel({
        notifications: ALL_MANAGED_IDS.map((id) => ({ id })),
      });
      this.scheduledCount.set(0);
    } catch {
      // Ignore cancel errors when nothing is pending.
    }
  }

  /** Sends one immediate local sample notification on the Daily channel using notification.ogg. */
  async sendTestNotification(): Promise<void> {
    if (!this.isNative) {
      this.statusMessage.set('Test alerts are available in the Android app.');
      return;
    }
    if (this.permission() !== 'granted') {
      const ok = await this.requestPermissionAndEnable();
      if (!ok) return;
    }
    await this.ensureChannels();
    const { plugin: LocalNotifications } = await this.getPlugin();
    const loc = this.location.locationLabel() || 'your city';
    await LocalNotifications.schedule({
      notifications: [
        {
          id: NOTIF_IDS.test,
          title: 'Weather Now Alerts Ready',
          body: `Local forecast reminders are active for ${loc}.`,
          channelId: 'weather_daily_v1',
          sound: SHARED_SOUND,
          smallIcon: 'ic_stat_weather_now',
          iconColor: '#5D63FF',
          extra: { route: '/' },
          isExactNotification: false,
          schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: false },
        },
      ],
    });
    this.statusMessage.set('Sample notification scheduled (arrives in ~3 seconds).');
  }

  async syncLocalSchedules(): Promise<void> {
    if (!this.isNative || this.permission() !== 'granted' || !this.weather.notifications()) return;
    const today = this.weather.dailyForecast()[0];
    const tomorrow = this.weather.dailyForecast()[1];
    const aqi = this.air.current()?.us_aqi;
    const loc = this.location.locationLabel();
    if (!today) return;

    const notifications: LocalNotificationSchema[] = [];
    const baseAt = (offsetMinutes: number) => new Date(Date.now() + offsetMinutes * 60_000);
    const tomorrowMorning = new Date();
    tomorrowMorning.setDate(tomorrowMorning.getDate() + 1);
    tomorrowMorning.setHours(8, 0, 0, 0);

    const common = {
      sound: SHARED_SOUND,
      smallIcon: 'ic_stat_weather_now',
      iconColor: '#5D63FF',
      isExactNotification: false,
    };

    // Daily weather digest (8:00 AM next day using cached Open-Meteo model data)
    const high =
      today.temperature_2m_max != null
        ? `${Math.round(
            this.weather.temperatureUnit() === 'fahrenheit'
              ? (today.temperature_2m_max * 9) / 5 + 32
              : today.temperature_2m_max,
          )}${temperatureUnitLabel(this.weather.temperatureUnit())}`
        : null;
    notifications.push({
      ...common,
      id: NOTIF_IDS.daily,
      title: `Morning forecast · ${loc}`,
      body: high
        ? `Expected high around ${high}. Open Weather Now for live model updates.`
        : `Tap to view today's forecast for ${loc}.`,
      channelId: 'weather_daily_v1',
      extra: { route: '/' },
      schedule: { at: tomorrowMorning, allowWhileIdle: false },
    });

    // Rain & thunderstorm checks (model-based forecasts, NOT official warnings)
    const rainChance = today.precipitation_probability_max ?? 0;
    const code = tomorrow?.weather_code ?? today.weather_code ?? null;
    if (code != null && [95, 96, 99].includes(code)) {
      notifications.push({
        ...common,
        id: NOTIF_IDS.thunder,
        title: `Thunderstorm forecast · ${loc}`,
        body: 'Model-based forecast indicates storm risk. Tap for hourly details.',
        channelId: 'weather_thunder_v1',
        extra: { route: '/forecast' },
        schedule: { at: baseAt(45), allowWhileIdle: false },
      });
    } else if (rainChance >= 60) {
      notifications.push({
        ...common,
        id: NOTIF_IDS.rain,
        title: `Rain likely · ${loc}`,
        body: `${Math.round(rainChance)}% chance of precipitation in the latest forecast.`,
        channelId: 'weather_rain_v1',
        extra: { route: '/forecast' },
        schedule: { at: baseAt(60), allowWhileIdle: false },
      });
    }

    if (today.uv_index_max != null && today.uv_index_max >= 6) {
      notifications.push({
        ...common,
        id: NOTIF_IDS.uv,
        title: `High UV today · ${loc}`,
        body: `Peak UV index around ${formatNumber(today.uv_index_max, 1)}. Use sun protection.`,
        channelId: 'weather_uv_v1',
        extra: { route: '/' },
        schedule: { at: baseAt(90), allowWhileIdle: false },
      });
    }

    if (today.wind_gusts_10m_max != null && today.wind_gusts_10m_max >= 40) {
      notifications.push({
        ...common,
        id: NOTIF_IDS.wind,
        title: `Strong wind gusts · ${loc}`,
        body: `Gusts up to ${formatWindSpeed(today.wind_gusts_10m_max, this.weather.windUnit(), 0)}.`,
        channelId: 'weather_insights_v1',
        extra: { route: '/' },
        schedule: { at: baseAt(120), allowWhileIdle: false },
      });
    } else if (aqi != null && aqi > 100) {
      notifications.push({
        ...common,
        id: NOTIF_IDS.aqi,
        title: `Elevated AQI · ${loc}`,
        body: `US AQI is ${Math.round(aqi)}. Open Air Quality for pollutant details.`,
        channelId: 'weather_insights_v1',
        extra: { route: '/air-quality' },
        schedule: { at: baseAt(120), allowWhileIdle: false },
      });
    }

    try {
      const { plugin: LocalNotifications } = await this.getPlugin();
      await LocalNotifications.cancel({
        notifications: ALL_MANAGED_IDS.filter((id) => id !== NOTIF_IDS.test).map((id) => ({ id })),
      });
      await LocalNotifications.schedule({ notifications });
      this.scheduledCount.set(notifications.length);
    } catch {
      // Keep UI unaffected if OS denies scheduling quota.
    }
  }
}
