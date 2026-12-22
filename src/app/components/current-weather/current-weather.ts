import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import {
  LucideAlertCircle,
  LucideArrowUpRight,
  LucideMapPin,
  LucideRefreshCw,
  LucideThermometer,
} from '@lucide/angular';
import { Location } from '../../services/location';
import { Router } from '@angular/router';
import { Weather } from '../../services/weather';
import {
  convertTemperature,
  formatLocalDate,
  formatLocalTime,
  formatNumber,
  formatTemperature,
  getWeatherCondition,
  temperatureUnitLabel,
} from '../../utils/weather.utils';
import { CompassOtter } from '../compass-otter/compass-otter';
import { ForecastCard } from '../forecast-card/forecast-card';
import { WeatherIcon } from '../weather-icon/weather-icon';

@Component({
  imports: [
    CompassOtter,
    ForecastCard,
    LucideAlertCircle,
    LucideArrowUpRight,
    LucideMapPin,
    LucideRefreshCw,
    LucideThermometer,
    WeatherIcon,
  ],
  selector: 'app-current-weather',
  styleUrl: './current-weather.scss',
  templateUrl: './current-weather.html',
})
export class CurrentWeather {
  private readonly weather = inject(Weather);
  private readonly locations = inject(Location);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly now = signal(new Date());

  readonly locationLabel = this.locations.locationLabel;
  readonly current = this.weather.currentWeather;
  readonly isLoading = this.weather.isLoading;
  readonly errorMessage = this.weather.errorMessage;
  readonly temperatureUnit = this.weather.temperatureUnit;
  readonly selectedDay = this.weather.selectedDay;
  readonly glassMx = signal(22);
  readonly glassMy = signal(24);
  readonly glassActive = signal(false);
  readonly tiltX = signal(0);
  readonly tiltY = signal(0);

  readonly timezone = computed(
    () => this.weather.response()?.timezone ?? this.weather.selectedLocation().timezone ?? null,
  );
  readonly unitSymbol = computed(() => temperatureUnitLabel(this.temperatureUnit()));

  readonly temperatureValue = computed(() => {
    const converted = convertTemperature(this.current()?.temperature_2m, this.temperatureUnit());
    return converted === null ? '—' : formatNumber(converted, 0);
  });
  readonly displayedTemperature = signal('—');
  private previousTemperature: number | null = null;

  readonly condition = computed(() =>
    getWeatherCondition(this.current()?.weather_code, this.current()?.is_day),
  );

  readonly feelsLike = computed(() =>
    formatTemperature(this.current()?.apparent_temperature, this.temperatureUnit(), 0),
  );

  readonly nextThreeDays = computed(() => this.weather.dailyForecast().slice(1, 4));

  readonly localDate = computed(() => formatLocalDate(this.now(), this.timezone()));
  readonly localTime = computed(() =>
    formatLocalTime(this.now(), this.timezone(), this.weather.clockFormat() === '12h'),
  );

  readonly lastUpdatedLabel = computed(() => {
    const updated = this.weather.lastUpdated();
    return updated
      ? formatLocalTime(updated, this.timezone(), this.weather.clockFormat() === '12h')
      : null;
  });

  constructor() {
    effect((cleanup) => {
      const value = convertTemperature(this.current()?.temperature_2m, this.temperatureUnit());
      if (value === null) {
        this.displayedTemperature.set('—');
        this.previousTemperature = null;
        return;
      }
      const animate =
        this.weather.animations() &&
        !this.weather.reducedMotion() &&
        typeof window.matchMedia === 'function' &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const from = this.previousTemperature ?? value - 5;
      this.previousTemperature = value;
      if (!animate || from === value) {
        this.displayedTemperature.set(formatNumber(value));
        return;
      }
      const start = performance.now();
      let frame = 0;
      const render = (time: number) => {
        const progress = Math.min(1, (time - start) / 350);
        this.displayedTemperature.set(
          formatNumber(from + (value - from) * (1 - Math.pow(1 - progress, 3))),
        );
        if (progress < 1) frame = requestAnimationFrame(render);
      };
      frame = requestAnimationFrame(render);
      cleanup(() => cancelAnimationFrame(frame));
    });
    const timerId = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) this.now.set(new Date());
    }, 30_000);
    this.destroyRef.onDestroy(() => clearInterval(timerId));
  }

  selectDay(time: string): void {
    this.weather.selectDay(this.selectedDay() === time ? null : time);
  }

  openStats(): void {
    void this.router.navigate(['/forecast']);
  }

  refresh(): void {
    this.weather.refresh();
  }

  onGlassMove(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    const el = event.currentTarget as HTMLElement | null;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    this.glassMx.set(Math.round(x * 1000) / 10);
    this.glassMy.set(Math.round(y * 1000) / 10);
    this.tiltY.set(Math.round((x - 0.5) * 3.4 * 100) / 100);
    this.tiltX.set(Math.round((0.5 - y) * 2.8 * 100) / 100);
    this.glassActive.set(true);
  }

  onGlassLeave(): void {
    this.glassActive.set(false);
    this.tiltX.set(0);
    this.tiltY.set(0);
  }
}
