import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  Chart,
  CategoryScale,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  ChartConfiguration,
} from 'chart.js';
import { Weather } from '../../services/weather';
import { Theme } from '../../services/theme';
import { ForecastDay, HourlyForecast } from '../../models/weather.models';
import { FancySelect, SelectOption } from '../fancy-select/fancy-select';
import {
  convertTemperature,
  convertWindSpeed,
  formatForecastDate,
  forecastInstant,
  formatApiTime,
  localDateKey,
  formatNumber,
  temperatureUnitLabel,
} from '../../utils/weather.utils';

Chart.register(
  CategoryScale,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
);
type Metric = 'temperature' | 'feels' | 'rain' | 'humidity' | 'wind' | 'uv' | 'pressure';
type Range = '6' | '12' | '24' | 'day' | '7d' | '16d';
interface ChartPoint {
  key: string;
  label: string;
  value: number | null;
}
@Component({
  selector: 'app-temperature-chart',
  imports: [FancySelect],
  templateUrl: './temperature-chart.html',
  styleUrl: './temperature-chart.scss',
})
export class TemperatureChart {
  readonly weather = inject(Weather);
  private readonly theme = inject(Theme);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private chart: Chart<'line', (number | null)[], string> | null = null;
  readonly chartError = signal(false);
  readonly metric = signal<Metric>('temperature');
  readonly range = signal<Range>('6');
  readonly metrics: { id: Metric; label: string }[] = [
    { id: 'temperature', label: 'Temperature' },
    { id: 'feels', label: 'Feels like' },
    { id: 'rain', label: 'Rain chance' },
    { id: 'humidity', label: 'Humidity' },
    { id: 'wind', label: 'Wind' },
    { id: 'uv', label: 'UV index' },
    { id: 'pressure', label: 'Pressure' },
  ];
  readonly ranges: { id: Range; label: string }[] = [
    { id: '6', label: '6 hours' },
    { id: '12', label: '12 hours' },
    { id: '24', label: '24 hours' },
    { id: 'day', label: 'Selected day' },
    { id: '7d', label: '7 days' },
    { id: '16d', label: '16 days' },
  ];
  readonly rangeOptions: SelectOption[] = this.ranges.map((r) => ({
    value: r.id,
    label: r.label,
  }));
  setRange(value: string): void {
    this.range.set(value as Range);
  }
  readonly unit = computed(() => {
    switch (this.metric()) {
      case 'temperature':
      case 'feels':
        return temperatureUnitLabel(this.weather.temperatureUnit());
      case 'rain':
      case 'humidity':
        return '%';
      case 'wind':
        return this.weather.windUnit();
      case 'pressure':
        return 'hPa';
      default:
        return '';
    }
  });
  readonly title = computed(
    () => this.metrics.find((metric) => metric.id === this.metric())?.label ?? 'Weather',
  );
  readonly series = computed<ChartPoint[]>(() => {
    const range = this.range();
    const daily = range === '7d' || range === '16d';
    const hour12 = this.weather.clockFormat() === '12h';
    if (daily)
      return this.weather
        .dailyForecast()
        .slice(0, range === '7d' ? 7 : 16)
        .map((day) => ({
          key: day.time,
          label: formatForecastDate(day.time, { weekday: 'short', day: 'numeric' }),
          value: this.dailyValue(day),
        }));
    const current = this.weather.currentWeather()?.time;
    if (!current) return [];
    const response = this.weather.response();
    const currentInstant = forecastInstant(current, response?.utc_offset_seconds);
    const day =
      this.weather.selectedDay() ??
      (currentInstant ? localDateKey(currentInstant, response?.timezone) : null) ??
      current.slice(0, 10);
    const rows = this.weather.hourlyForecast();
    const filtered =
      range === 'day'
        ? rows.filter((row) => {
            const instant = forecastInstant(row.time, response?.utc_offset_seconds);
            return (
              (instant ? localDateKey(instant, response?.timezone) : null) === day ||
              (!response?.timezone && row.time.startsWith(day))
            );
          })
        : rows
            .filter((row) => row.time.slice(0, 13) >= current.slice(0, 13))
            .slice(0, Number(range));
    return filtered.map((row) => ({
      key: row.time,
      label: formatApiTime(row.time, response?.utc_offset_seconds, response?.timezone, hour12),
      value: this.hourlyValue(row),
    }));
  });
  readonly summary = computed(() => {
    const values = this.series().flatMap((point) => (point.value == null ? [] : [point.value]));
    return values.length
      ? 'Range ' +
          formatNumber(Math.min(...values), 1) +
          '–' +
          formatNumber(Math.max(...values), 1) +
          ' ' +
          this.unit()
      : 'No values available';
  });
  readonly fmt = formatNumber;
  constructor() {
    effect(() => {
      if (this.weather.selectedDay()) this.range.set('day');
    });
    effect(() => {
      const canvas = this.canvas()?.nativeElement;
      const data = this.series();
      const dark = this.theme.isDark();
      const title = this.title();
      const unit = this.unit();
      const motion = this.weather.animations() && !this.weather.reducedMotion();
      this.chart?.destroy();
      this.chart = null;
      if (!canvas || !data.some((point) => point.value != null)) return;
      try {
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          this.chartError.set(true);
          return;
        }
        const color = dark ? '#a1a9ff' : '#5d63ff';
        const muted = dark ? '#a4abc2' : '#85899a';
        const gradient = ctx.createLinearGradient(0, 0, 0, 230);
        gradient.addColorStop(0, '#5d63ff47');
        gradient.addColorStop(1, '#5d63ff00');
        const currentHour = this.weather.currentWeather()?.time.slice(0, 13);
        const index = data.findIndex(
          (point) => point.key.includes('T') && point.key.slice(0, 13) === currentHour,
        );
        const config: ChartConfiguration<'line', (number | null)[], string> = {
          type: 'line',
          data: {
            labels: data.map((point) => point.label),
            datasets: [
              {
                label: title,
                data: data.map((point) => point.value),
                borderColor: color,
                borderWidth: 2.5,
                tension: 0.4,
                fill: true,
                backgroundColor: gradient,
                pointRadius: data.map((_, i) => (i === index ? 6 : 2.5)),
                pointHoverRadius: 6,
                pointBackgroundColor: color,
                spanGaps: false,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: motion ? { duration: 400 } : false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (context) => title + ': ' + formatNumber(context.parsed.y, 1) + ' ' + unit,
                },
              },
            },
            scales: {
              x: {
                ticks: { color: muted, maxTicksLimit: 8 },
                grid: { color: dark ? '#30364c' : '#e8eaf2' },
                border: { display: false },
              },
              y: {
                ticks: { color: muted, callback: (value) => value + ' ' + unit },
                grid: { color: dark ? '#30364c' : '#e8eaf2' },
                border: { display: false },
              },
            },
            onClick: (_event, elements) => {
              const point = data[elements[0]?.index ?? -1];
              if (point?.key.includes('T')) this.weather.selectHour(point.key);
              else if (point) this.weather.selectDay(point.key);
            },
          },
        };
        this.chart = new Chart(ctx, config);
        this.chartError.set(false);
      } catch {
        this.chartError.set(true);
      }
    });
    inject(DestroyRef).onDestroy(() => this.chart?.destroy());
  }
  private hourlyValue(row: HourlyForecast): number | null {
    switch (this.metric()) {
      case 'temperature':
        return convertTemperature(row.temperature_2m, this.weather.temperatureUnit());
      case 'feels':
        return convertTemperature(row.apparent_temperature, this.weather.temperatureUnit());
      case 'rain':
        return row.precipitation_probability;
      case 'humidity':
        return row.relative_humidity_2m;
      case 'wind':
        return convertWindSpeed(row.wind_speed_10m, this.weather.windUnit());
      case 'uv':
        return row.uv_index;
      case 'pressure':
        return row.pressure_msl;
    }
  }
  private dailyValue(row: ForecastDay): number | null {
    switch (this.metric()) {
      case 'temperature':
        return convertTemperature(row.temperature_2m_max, this.weather.temperatureUnit());
      case 'feels':
        return convertTemperature(row.apparent_temperature_max, this.weather.temperatureUnit());
      case 'rain':
        return row.precipitation_probability_max;
      case 'humidity':
        return row.relative_humidity_2m_mean ?? null;
      case 'wind':
        return convertWindSpeed(row.wind_speed_10m_max, this.weather.windUnit());
      case 'uv':
        return row.uv_index_max;
      case 'pressure':
        return row.pressure_msl_mean ?? null;
    }
  }
}
