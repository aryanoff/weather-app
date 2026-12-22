import { Component, input, output } from '@angular/core';
import { LucideDroplets } from '@lucide/angular';
import { ForecastDay, TemperatureUnit } from '../../models/weather.models';
import { WeatherIcon } from '../weather-icon/weather-icon';
import {
  formatForecastDate,
  formatNumber,
  formatTemperature,
  getWeatherCondition,
} from '../../utils/weather.utils';

@Component({
  imports: [LucideDroplets, WeatherIcon],
  selector: 'app-forecast-card',
  styleUrl: './forecast-card.scss',
  templateUrl: './forecast-card.html',
})
export class ForecastCard {
  readonly day = input.required<ForecastDay>();
  readonly unit = input<TemperatureUnit>('celsius');
  readonly selected = input(false);
  readonly select = output<string>();

  readonly formatDate = formatForecastDate;
  readonly formatTemperature = formatTemperature;
  readonly formatNumber = formatNumber;
  readonly condition = getWeatherCondition;
}
