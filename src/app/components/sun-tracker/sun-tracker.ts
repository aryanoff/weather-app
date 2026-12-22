import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { LucideMoon, LucideSun } from '@lucide/angular';
import { Weather } from '../../services/weather';
import {
  forecastInstant,
  formatApiTime,
  formatLocalTime,
  formatNumber,
  localDateKey,
} from '../../utils/weather.utils';

@Component({
  selector: 'app-sun-tracker',
  imports: [LucideMoon, LucideSun],
  templateUrl: './sun-tracker.html',
  styleUrl: './sun-tracker.scss',
})
export class SunTracker {
  readonly weather = inject(Weather);
  private readonly now = signal(new Date());
  private readonly dayIndex = computed(() => {
    const key = localDateKey(
      this.now(),
      this.weather.response()?.timezone ?? this.weather.selectedLocation().timezone,
    );
    return this.weather.dailyForecast().findIndex((day) => day.time === key);
  });
  readonly today = computed(() => this.weather.dailyForecast()[Math.max(0, this.dayIndex())]);
  readonly tomorrow = computed(
    () => this.weather.dailyForecast()[Math.max(0, this.dayIndex()) + 1],
  );
  readonly localTime = computed(() =>
    formatLocalTime(
      this.now(),
      this.weather.response()?.timezone ?? this.weather.selectedLocation().timezone,
      this.weather.clockFormat() === '12h',
    ),
  );
  readonly format = (time: string | null | undefined) =>
    formatApiTime(
      time,
      this.weather.response()?.utc_offset_seconds,
      this.weather.response()?.timezone,
      this.weather.clockFormat() === '12h',
    );
  readonly duration = computed(() => {
    const value = this.today()?.daylight_duration;
    return value == null ? '—' : formatNumber(value / 3600, 1) + ' h';
  });
  readonly daylight = computed(() => {
    const today = this.today();
    const offset = this.weather.response()?.utc_offset_seconds;
    const start = this.instant(today?.sunrise, offset);
    const end = this.instant(today?.sunset, offset);
    const time = this.now().getTime();
    if (start == null || end == null || end <= start)
      return {
        progress: 0,
        day: today?.daylight_duration === 86400,
        label:
          today?.daylight_duration === 86400
            ? 'Polar day'
            : today?.daylight_duration === 0
              ? 'Polar night'
              : 'Sun times unavailable',
        remaining: '—',
      };
    if (time < start)
      return {
        progress: 0,
        day: false,
        label: 'Until sunrise',
        remaining: this.countdown(start - time),
      };
    if (time < end)
      return {
        progress: (time - start) / (end - start),
        day: true,
        label: 'Until sunset',
        remaining: this.countdown(end - time),
      };
    const tomorrow = this.instant(this.tomorrow()?.sunrise, offset);
    return {
      progress: 1,
      day: false,
      label: 'Until next sunrise',
      remaining: tomorrow == null ? '—' : this.countdown(tomorrow - time),
    };
  });
  readonly dot = computed(() => {
    const angle = Math.PI * (1 - this.daylight().progress);
    return { x: 100 + 82 * Math.cos(angle), y: 94 - 82 * Math.sin(angle) };
  });
  readonly moon = computed(() => {
    const value = this.today()?.moon_phase;
    if (value == null) return null;
    const phases = [
      'New moon',
      'Waxing crescent',
      'First quarter',
      'Waxing gibbous',
      'Full moon',
      'Waning gibbous',
      'Last quarter',
      'Waning crescent',
    ];
    return phases[Math.round((((value % 1) + 1) % 1) * 8) % 8];
  });
  constructor() {
    const id = setInterval(() => {
      if (!document.hidden) this.now.set(new Date());
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }
  private instant(time: string | null | undefined, offset: number | undefined): number | null {
    return forecastInstant(time, offset)?.getTime() ?? null;
  }
  private countdown(ms: number): string {
    const seconds = Math.max(0, Math.floor(ms / 1000));
    const parts = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60];
    return parts.map((value) => String(value).padStart(2, '0')).join(':');
  }
}
