import { Component, computed, input } from '@angular/core';
import { getWeatherCondition } from '../../utils/weather.utils';

@Component({
  selector: 'app-weather-icon',
  templateUrl: './weather-icon.html',
  styleUrl: './weather-icon.scss',
})
export class WeatherIcon {
  readonly code = input<number | null | undefined>(null);
  readonly isDay = input<boolean | number | null | undefined>(true);

  protected readonly icon = computed(() => getWeatherCondition(this.code(), this.isDay()).icon);
  protected readonly showSun = computed(() =>
    ['clear-day', 'partly-cloudy-day'].includes(this.icon()),
  );
  protected readonly showMoon = computed(() =>
    ['clear-night', 'partly-cloudy-night'].includes(this.icon()),
  );
  protected readonly partlyCloudy = computed(() => this.icon().startsWith('partly-cloudy'));
  protected readonly showCloud = computed(
    () => !this.icon().startsWith('clear') && this.icon() !== 'unknown',
  );
}
