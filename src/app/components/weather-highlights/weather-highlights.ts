import { Component, computed, inject } from '@angular/core';
import {
  LucideCloud,
  LucideCloudRain,
  LucideDroplets,
  LucideSun,
  LucideThermometer,
  LucideWind,
} from '@lucide/angular';
import { Weather } from '../../services/weather';
import {
  formatNumber,
  formatTemperature,
  formatVisibility,
  formatWindSpeed,
  uvCategory,
  windDirection,
} from '../../utils/weather.utils';

@Component({
  selector: 'app-weather-highlights',
  imports: [LucideCloud, LucideCloudRain, LucideDroplets, LucideSun, LucideThermometer, LucideWind],
  templateUrl: './weather-highlights.html',
  styleUrl: './weather-highlights.scss',
})
export class WeatherHighlights {
  readonly weather = inject(Weather);
  readonly cards = computed(() => {
    const c = this.weather.currentWeather();
    const today = this.weather.dailyForecast()[0];
    const tempUnit = this.weather.temperatureUnit();
    const windUnit = this.weather.windUnit();
    const pct = (v: number | null | undefined) => (v == null ? '—' : formatNumber(v) + '%');
    const rain = (v: number | null | undefined) => this.weather.formatPrecipitation(v);
    const difference =
      c?.temperature_2m != null && c.apparent_temperature != null
        ? c.apparent_temperature - c.temperature_2m
        : null;
    return [
      {
        id: 'feels',
        title: 'Feels Like',
        value: formatTemperature(c?.apparent_temperature, tempUnit),
        note:
          difference == null
            ? 'Unavailable'
            : Math.abs(difference) < 1
              ? 'Close to actual temperature'
              : difference > 0
                ? 'Warmer than actual'
                : 'Cooler than actual',
      },
      {
        id: 'wind',
        title: 'Wind',
        value: formatWindSpeed(c?.wind_speed_10m, windUnit),
        note:
          windDirection(c?.wind_direction_10m) +
          ' · Gusts ' +
          formatWindSpeed(c?.wind_gusts_10m, windUnit),
      },
      {
        id: 'rain',
        title: 'Rain Amount',
        value: rain(today?.rain_sum),
        note: 'Today forecast · ' + pct(today?.precipitation_probability_max) + ' chance',
      },
      {
        id: 'humidity',
        title: 'Humidity',
        value: pct(c?.relative_humidity_2m),
        note: 'Relative humidity',
      },
      {
        id: 'uv',
        title: 'UV Index',
        value: formatNumber(c?.uv_index, 1),
        note: uvCategory(c?.uv_index),
      },
      {
        id: 'cloud',
        title: 'Cloud Cover',
        value: pct(c?.cloud_cover),
        note: 'Total cloud coverage',
      },
    ];
  });
  readonly details = computed(() => {
    const c = this.weather.currentWeather();
    const today = this.weather.dailyForecast()[0];
    const withUnit = (v: number | null | undefined, unit: string, digits = 1) =>
      v == null ? '—' : formatNumber(v, digits) + ' ' + unit;
    return [
      ['Visibility', formatVisibility(c?.visibility)],
      ['Sea-level pressure', withUnit(c?.pressure_msl, 'hPa')],
      ['Surface pressure', withUnit(c?.surface_pressure, 'hPa')],
      ['Dew point', formatTemperature(c?.dew_point_2m, this.weather.temperatureUnit())],
      ['Wind gusts', formatWindSpeed(c?.wind_gusts_10m, this.weather.windUnit())],
      ['Current rain', this.weather.formatPrecipitation(c?.rain)],
      ['Snowfall', withUnit(c?.snowfall, 'cm')],
      ['Snow depth', withUnit(c?.snow_depth, 'm')],
      [
        'Sunshine duration',
        today?.sunshine_duration == null
          ? '—'
          : formatNumber(today.sunshine_duration / 3600, 1) + ' h',
      ],
      [
        'Daylight duration',
        today?.daylight_duration == null
          ? '—'
          : formatNumber(today.daylight_duration / 3600, 1) + ' h',
      ],
      ['Solar radiation', withUnit(c?.shortwave_radiation, 'W/m²')],
      ['Low cloud', withUnit(c?.cloud_cover_low, '%', 0)],
      ['Mid cloud', withUnit(c?.cloud_cover_mid, '%', 0)],
      ['High cloud', withUnit(c?.cloud_cover_high, '%', 0)],
    ];
  });
}
