import { Component, computed, inject, signal } from '@angular/core';
import { Weather } from '../../services/weather';
import { CompassOtter } from '../../components/compass-otter/compass-otter';
import { DatePagination } from '../../components/date-pagination/date-pagination';
import { ForecastCard } from '../../components/forecast-card/forecast-card';
import { ShareForecast } from '../../components/share-forecast/share-forecast';
import {
  formatForecastDate,
  formatApiTime,
  formatNumber,
  formatTemperature,
  formatWindSpeed,
} from '../../utils/weather.utils';

@Component({
  selector: 'app-forecast-page',
  imports: [CompassOtter, DatePagination, ForecastCard, ShareForecast],
  templateUrl: './forecast.html',
  styleUrl: './forecast.scss',
})
export class ForecastPage {
  readonly weather = inject(Weather);
  readonly limit = signal(7);
  readonly days = computed(() => this.weather.dailyForecast().slice(0, this.limit()));
  readonly selected = computed(
    () => this.days().find((day) => day.time === this.weather.selectedDay()) ?? this.days()[0],
  );
  readonly date = formatForecastDate;
  readonly temp = formatTemperature;
  readonly wind = formatWindSpeed;
  readonly number = formatNumber;
  readonly formatTime = (time: string | null | undefined, hour12: boolean) =>
    formatApiTime(
      time,
      this.weather.response()?.utc_offset_seconds,
      this.weather.response()?.timezone,
      hour12,
    );
  readonly range = computed(() => {
    const values = this.days()
      .flatMap((day) => [day.temperature_2m_min, day.temperature_2m_max])
      .filter((value): value is number => value != null);
    return values.length ? { min: Math.min(...values), max: Math.max(...values) } : null;
  });
  position(value: number | null): number {
    const range = this.range();
    return value == null || !range
      ? 0
      : Math.max(
          0,
          Math.min(100, ((value - range.min) / Math.max(1, range.max - range.min)) * 100),
        );
  }
}
