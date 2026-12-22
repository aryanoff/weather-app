import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { DOCUMENT, DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  EMPTY,
  Observable,
  TimeoutError,
  catchError,
  distinctUntilChanged,
  finalize,
  of,
  retry,
  shareReplay,
  switchMap,
  tap,
  throwError,
  timeout,
  timer,
} from 'rxjs';
import {
  CURRENT_WEATHER_FIELDS,
  DAILY_WEATHER_FIELDS,
  FORECAST_API_URL,
  FORECAST_DAYS,
  FORECAST_TIMEOUT_MS,
  HOURLY_WEATHER_FIELDS,
  WEATHER_CACHE_TTL_MS,
} from '../constants/weather-api';
import {
  CurrentWeather,
  ForecastDay,
  HourlyForecast,
  TemperatureUnit,
  WeatherLocation,
  WeatherPreferences,
  WeatherResponse,
  WindUnit,
} from '../models/weather.models';
import { Location } from './location';
import { Storage } from './storage';
import { formatNumber } from '../utils/weather.utils';

interface WeatherCacheEntry {
  response: WeatherResponse;
  updatedAt: number;
}

interface WeatherState {
  locationKey: string;
  response: WeatherResponse | null;
  lastUpdated: Date | null;
  isLoading: boolean;
  errorMessage: string | null;
}

const PREFERENCES_KEY = 'weather-units';
const PERSISTENT_CACHE_KEY = 'weather-last-forecast';
const MAX_CACHE_ENTRIES = 20;

@Injectable({ providedIn: 'root' })
export class Weather {
  private readonly http = inject(HttpClient);
  private readonly location = inject(Location);
  private readonly document = inject(DOCUMENT);
  private readonly storage = inject(Storage);
  private readonly cache = new Map<string, WeatherCacheEntry>();
  private readonly inFlight = new Map<string, Observable<WeatherResponse>>();
  private readonly refreshVersion = signal(0);
  readonly selectedLocation = this.location.selectedLocation;

  private readonly state = signal<WeatherState>({
    locationKey: '',
    response: null,
    lastUpdated: null,
    isLoading: true,
    errorMessage: null,
  });

  private readonly selectedLocationKey = computed(() => this.locationKey(this.selectedLocation()));

  // A new city invalidates the visible response immediately, even before RxJS cancels the old request.
  readonly response = computed(() => this.visibleState()?.response ?? null);
  readonly currentWeather = computed<CurrentWeather | null>(() => this.response()?.current ?? null);
  readonly hourlyWeather = computed(() => this.response()?.hourly ?? null);
  readonly dailyWeather = computed(() => this.response()?.daily ?? null);
  readonly isLoading = computed(() => this.visibleState()?.isLoading ?? true);
  readonly errorMessage = computed(() => this.visibleState()?.errorMessage ?? null);
  readonly lastUpdated = computed(() => this.visibleState()?.lastUpdated ?? null);

  readonly selectedDay = signal<string | null>(null);
  readonly selectedHour = signal<string | null>(null);
  private readonly preferences = signal(this.readPreferences());
  readonly temperatureUnit = computed(() => this.preferences().temperatureUnit);
  readonly windUnit = computed(() => this.preferences().windUnit);
  readonly precipitationUnit = computed(() => this.preferences().precipitationUnit ?? 'mm');
  readonly clockFormat = computed(() => this.preferences().clockFormat ?? '12h');
  readonly refreshInterval = computed(() => this.preferences().refreshInterval ?? 15);
  readonly animations = computed(() => this.preferences().animations ?? true);
  readonly reducedMotion = computed(() => this.preferences().reducedMotion ?? false);
  readonly notifications = computed(() => this.preferences().notifications ?? true);
  readonly uiSounds = computed(() => this.preferences().uiSounds ?? true);

  readonly hourlyForecast = computed<HourlyForecast[]>(() => {
    const hourly = this.hourlyWeather();
    if (!hourly) return [];

    return hourly.time.map((time, index) => ({
      time,
      temperature_2m: hourly.temperature_2m?.[index] ?? null,
      relative_humidity_2m: hourly.relative_humidity_2m?.[index] ?? null,
      apparent_temperature: hourly.apparent_temperature?.[index] ?? null,
      precipitation_probability: hourly.precipitation_probability?.[index] ?? null,
      precipitation: hourly.precipitation?.[index] ?? null,
      weather_code: hourly.weather_code?.[index] ?? null,
      wind_speed_10m: hourly.wind_speed_10m?.[index] ?? null,
      wind_direction_10m: hourly.wind_direction_10m?.[index] ?? null,
      wind_gusts_10m: hourly.wind_gusts_10m?.[index] ?? null,
      uv_index: hourly.uv_index?.[index] ?? null,
      visibility: hourly.visibility?.[index] ?? null,
      is_day: hourly.is_day?.[index] ?? null,
      pressure_msl: hourly.pressure_msl?.[index] ?? null,
      cloud_cover: hourly.cloud_cover?.[index] ?? null,
      dew_point_2m: hourly.dew_point_2m?.[index] ?? null,
      rain: hourly.rain?.[index] ?? null,
      showers: hourly.showers?.[index] ?? null,
      snowfall: hourly.snowfall?.[index] ?? null,
      snow_depth: hourly.snow_depth?.[index] ?? null,
      surface_pressure: hourly.surface_pressure?.[index] ?? null,
      cloud_cover_low: hourly.cloud_cover_low?.[index] ?? null,
      cloud_cover_mid: hourly.cloud_cover_mid?.[index] ?? null,
      cloud_cover_high: hourly.cloud_cover_high?.[index] ?? null,
      shortwave_radiation: hourly.shortwave_radiation?.[index] ?? null,
      shortwave_radiation_instant: hourly.shortwave_radiation_instant?.[index] ?? null,
      uv_index_clear_sky: hourly.uv_index_clear_sky?.[index] ?? null,
    }));
  });

  readonly dailyForecast = computed<ForecastDay[]>(() => {
    const daily = this.dailyWeather();
    if (!daily) return [];

    return daily.time.map((time, index) => ({
      time,
      weather_code: daily.weather_code?.[index] ?? null,
      temperature_2m_max: daily.temperature_2m_max?.[index] ?? null,
      temperature_2m_min: daily.temperature_2m_min?.[index] ?? null,
      apparent_temperature_max: daily.apparent_temperature_max?.[index] ?? null,
      apparent_temperature_min: daily.apparent_temperature_min?.[index] ?? null,
      sunrise: daily.sunrise?.[index] ?? null,
      sunset: daily.sunset?.[index] ?? null,
      daylight_duration: daily.daylight_duration?.[index] ?? null,
      sunshine_duration: daily.sunshine_duration?.[index] ?? null,
      uv_index_max: daily.uv_index_max?.[index] ?? null,
      precipitation_sum: daily.precipitation_sum?.[index] ?? null,
      rain_sum: daily.rain_sum?.[index] ?? null,
      showers_sum: daily.showers_sum?.[index] ?? null,
      snowfall_sum: daily.snowfall_sum?.[index] ?? null,
      precipitation_hours: daily.precipitation_hours?.[index] ?? null,
      precipitation_probability_max: daily.precipitation_probability_max?.[index] ?? null,
      wind_speed_10m_max: daily.wind_speed_10m_max?.[index] ?? null,
      wind_gusts_10m_max: daily.wind_gusts_10m_max?.[index] ?? null,
      wind_direction_10m_dominant: daily.wind_direction_10m_dominant?.[index] ?? null,
      relative_humidity_2m_mean: daily.relative_humidity_2m_mean?.[index] ?? null,
      pressure_msl_mean: daily.pressure_msl_mean?.[index] ?? null,
      uv_index_clear_sky_max: daily.uv_index_clear_sky_max?.[index] ?? null,
      shortwave_radiation_sum: daily.shortwave_radiation_sum?.[index] ?? null,
      moonrise: daily.moonrise?.[index] ?? null,
      moonset: daily.moonset?.[index] ?? null,
      moon_phase: daily.moon_phase?.[index] ?? null,
    }));
  });

  constructor() {
    const saved = this.storage.read<{ key: string; entry: WeatherCacheEntry }>(
      PERSISTENT_CACHE_KEY,
    );
    if (
      saved &&
      typeof saved.key === 'string' &&
      Number.isFinite(saved.entry?.updatedAt) &&
      saved.entry?.response?.current &&
      Array.isArray(saved.entry.response.daily?.time) &&
      Array.isArray(saved.entry.response.hourly?.time)
    ) {
      this.cache.set(saved.key, saved.entry);
    }
    const timerId = setInterval(() => {
      const updated = this.lastUpdated();
      if (
        !this.document.hidden &&
        this.document.defaultView?.navigator.onLine !== false &&
        updated &&
        Date.now() - updated.getTime() >= this.refreshInterval() * 60000
      )
        this.refresh();
    }, 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timerId));
    const request = computed(() => ({
      location: this.selectedLocation(),
      locationKey: this.selectedLocationKey(),
      refresh: this.refreshVersion(),
    }));

    toObservable(request)
      .pipe(
        distinctUntilChanged(
          (previous, current) =>
            previous.locationKey === current.locationKey && previous.refresh === current.refresh,
        ),
        switchMap(({ location, locationKey }) => {
          const previous = this.state();
          const cached = this.cache.get(locationKey);
          if (previous.locationKey !== locationKey) {
            this.selectedDay.set(null);
            this.selectedHour.set(null);
          }

          this.state.set({
            locationKey,
            response:
              previous.locationKey === locationKey ? previous.response : (cached?.response ?? null),
            lastUpdated:
              previous.locationKey === locationKey
                ? previous.lastUpdated
                : cached
                  ? new Date(cached.updatedAt)
                  : null,
            isLoading: true,
            errorMessage: null,
          });

          return this.getForecast(location).pipe(
            tap((response) => {
              this.state.set({
                locationKey,
                response,
                lastUpdated: new Date(this.cache.get(locationKey)?.updatedAt ?? Date.now()),
                isLoading: false,
                errorMessage: null,
              });
            }),
            catchError((error: unknown) => {
              this.state.update((state) => ({ ...state, errorMessage: this.describeError(error) }));
              return EMPTY;
            }),
            finalize(() => {
              if (this.state().locationKey === locationKey) {
                this.state.update((state) => ({ ...state, isLoading: false }));
              }
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  setLocation(location: WeatherLocation): void {
    this.location.selectLocation(location);
  }

  selectDay(time: string | null): void {
    this.selectedDay.set(time);
    this.selectedHour.set(null);
  }

  selectHour(time: string | null): void {
    this.selectedHour.set(time);
  }

  refresh(): void {
    const key = this.selectedLocationKey();
    if (this.inFlight.has(key)) return;
    this.cache.delete(key);
    this.refreshVersion.update((version) => version + 1);
  }

  clearCache(): void {
    this.cache.clear();
    this.storage.remove(PERSISTENT_CACHE_KEY);
  }

  setPreference<K extends keyof WeatherPreferences>(key: K, value: WeatherPreferences[K]): void {
    this.preferences.update((preferences) => ({ ...preferences, [key]: value }));
    this.savePreferences();
  }

  resetPreferences(): void {
    this.preferences.set({ temperatureUnit: 'celsius', windUnit: 'km/h' });
    this.savePreferences();
  }

  formatPrecipitation(value: number | null | undefined): string {
    if (value == null || !Number.isFinite(value)) return '—';
    const unit = this.precipitationUnit();
    return formatNumber(unit === 'in' ? value / 25.4 : value, 2) + ' ' + unit;
  }

  setTemperatureUnit(unit: TemperatureUnit): void {
    this.preferences.update((preferences) => ({ ...preferences, temperatureUnit: unit }));
    this.savePreferences();
  }

  setWindUnit(unit: WindUnit): void {
    this.preferences.update((preferences) => ({ ...preferences, windUnit: unit }));
    this.savePreferences();
  }

  getForecast(location: WeatherLocation, force = false): Observable<WeatherResponse> {
    if (!this.validCoordinates(location)) {
      return throwError(() => new Error('Invalid location coordinates.'));
    }

    const key = this.locationKey(location);
    const existing = this.inFlight.get(key);
    if (existing) return existing;

    const cached = this.cache.get(key);
    if (!force && cached && Date.now() - cached.updatedAt < WEATHER_CACHE_TTL_MS) {
      return of(cached.response);
    }

    const params = new HttpParams({
      fromObject: {
        latitude: location.latitude.toString(),
        longitude: location.longitude.toString(),
        timezone: 'auto',
        forecast_days: FORECAST_DAYS.toString(),
        temperature_unit: 'celsius',
        wind_speed_unit: 'kmh',
        precipitation_unit: 'mm',
        timeformat: 'iso8601',
        current: CURRENT_WEATHER_FIELDS.join(','),
        hourly: HOURLY_WEATHER_FIELDS.join(','),
        daily: DAILY_WEATHER_FIELDS.join(','),
      },
    });

    const request = this.http.get<WeatherResponse>(FORECAST_API_URL, { params }).pipe(
      timeout(FORECAST_TIMEOUT_MS),
      retry({ count: 1, delay: (error: unknown) => this.retryDelay(error) }),
      tap((response) => {
        if (
          !response.current ||
          !Array.isArray(response.hourly?.time) ||
          !Array.isArray(response.daily?.time)
        )
          throw new Error('Weather response is incomplete.');
        this.storeResponse(key, response);
        if (location.name !== 'Current Location')
          this.storage.write(PERSISTENT_CACHE_KEY, { key, entry: this.cache.get(key) });
      }),
      finalize(() => this.inFlight.delete(key)),
      shareReplay({ bufferSize: 1, refCount: true }),
    );

    this.inFlight.set(key, request);
    return request;
  }

  private visibleState(): WeatherState | null {
    const state = this.state();
    return state.locationKey === this.selectedLocationKey() ? state : null;
  }

  private locationKey(location: WeatherLocation): string {
    return `${location.latitude},${location.longitude}`;
  }

  private validCoordinates({ latitude, longitude }: WeatherLocation): boolean {
    return (
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180
    );
  }

  private storeResponse(key: string, response: WeatherResponse): void {
    this.cache.delete(key);
    this.cache.set(key, { response, updatedAt: Date.now() });

    if (this.cache.size > MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest) this.cache.delete(oldest);
    }
  }

  private retryDelay(error: unknown): Observable<number> {
    if (error instanceof TimeoutError) return timer(1000);
    if (
      !(error instanceof HttpErrorResponse) ||
      ![0, 408, 500, 502, 503, 504].includes(error.status)
    ) {
      return throwError(() => error);
    }

    const retryAfter = error.headers.get('Retry-After');
    if (!retryAfter) return timer(1000);

    const seconds = Number(retryAfter);
    const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - Date.now();
    return Number.isFinite(delay) && delay >= 0 && delay <= 10_000
      ? timer(delay)
      : throwError(() => error);
  }

  private describeError(error: unknown): string {
    if (this.document.defaultView?.navigator.onLine === false) {
      return 'You are offline. Reconnect and try again.';
    }

    if (error instanceof TimeoutError) return 'The weather request timed out. Please try again.';
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0)
        return 'Could not reach the weather service. Check your connection and retry.';
      if (error.status === 400)
        return 'Weather data is unavailable for this request. Try another location.';
      if (error.status === 429)
        return 'Weather service request limit reached. Wait before trying again.';
      if (error.status >= 500)
        return 'The weather service is temporarily unavailable. Please try again.';
    }

    return error instanceof Error && error.message === 'Invalid location coordinates.'
      ? error.message
      : 'Unable to load weather data. Please try again.';
  }

  private readPreferences(): WeatherPreferences {
    try {
      const saved = this.document.defaultView?.localStorage.getItem(PREFERENCES_KEY);
      if (saved) {
        const value: Partial<WeatherPreferences> = JSON.parse(saved);
        const temperatureUnit = value?.temperatureUnit === 'fahrenheit' ? 'fahrenheit' : 'celsius';
        const windUnit =
          value?.windUnit === 'mph' || value?.windUnit === 'm/s' ? value.windUnit : 'km/h';
        return {
          temperatureUnit,
          windUnit,
          ...(value.precipitationUnit === 'in' || value.precipitationUnit === 'mm'
            ? { precipitationUnit: value.precipitationUnit }
            : {}),
          ...(value.clockFormat === '12h' || value.clockFormat === '24h'
            ? { clockFormat: value.clockFormat }
            : {}),
          ...([15, 30, 60, 180].includes(value.refreshInterval ?? 0)
            ? { refreshInterval: value.refreshInterval }
            : {}),
          ...(typeof value.animations === 'boolean' ? { animations: value.animations } : {}),
          ...(typeof value.reducedMotion === 'boolean'
            ? { reducedMotion: value.reducedMotion }
            : {}),
          ...(typeof value.notifications === 'boolean'
            ? { notifications: value.notifications }
            : {}),
          ...(typeof value.uiSounds === 'boolean' ? { uiSounds: value.uiSounds } : {}),
        };
      }
    } catch {
      // Use the default units when local storage is blocked or has invalid data.
    }

    return { temperatureUnit: 'celsius', windUnit: 'km/h' };
  }

  private savePreferences(): void {
    try {
      this.document.defaultView?.localStorage.setItem(
        PREFERENCES_KEY,
        JSON.stringify(this.preferences()),
      );
    } catch {
      // Current session preferences still work in browsers with restricted storage.
    }
  }
}
