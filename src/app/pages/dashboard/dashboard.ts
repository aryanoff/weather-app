import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideCalendarDays,
  LucideChartColumn,
  LucideMapPin,
  LucideSend,
  LucideWind,
} from '@lucide/angular';
import { AirQuality as AirQualityService } from '../../services/air-quality';
import { SavedCities } from '../../services/saved-cities';
import { Weather } from '../../services/weather';
import { AirQuality } from '../../components/air-quality/air-quality';
import { CurrentWeather } from '../../components/current-weather/current-weather';
import { OtherCities } from '../../components/other-cities/other-cities';
import { ShareForecast } from '../../components/share-forecast/share-forecast';
import { SunTracker } from '../../components/sun-tracker/sun-tracker';
import { TemperatureChart } from '../../components/temperature-chart/temperature-chart';
import { WeatherHighlights } from '../../components/weather-highlights/weather-highlights';
import { formatNumber } from '../../utils/weather.utils';

@Component({
  imports: [
    RouterLink,
    LucideCalendarDays,
    LucideChartColumn,
    LucideMapPin,
    LucideSend,
    LucideWind,
    AirQuality,
    CurrentWeather,
    OtherCities,
    ShareForecast,
    SunTracker,
    TemperatureChart,
    WeatherHighlights,
  ],
  selector: 'app-dashboard',
  styleUrl: './dashboard.scss',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  private readonly weather = inject(Weather);
  private readonly air = inject(AirQualityService);
  private readonly cities = inject(SavedCities);
  private readonly element = inject(ElementRef<HTMLElement>);

  readonly aqiLabel = computed(() => {
    const val = this.air.current()?.us_aqi;
    return val == null ? 'Air' : `AQI ${formatNumber(val)}`;
  });

  readonly cityCountLabel = computed(() => {
    const count = this.cities.cities().length;
    return count === 1 ? '1 city' : `${count} cities`;
  });

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(async () => {
      if (
        !this.weather.animations() ||
        this.weather.reducedMotion() ||
        typeof window.matchMedia !== 'function' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      )
        return;
      const { gsap } = await import('gsap');
      if (destroy.destroyed) return;
      const animation = gsap.context(
        () =>
          gsap.from('.dashboard-left > *, .dashboard-right > *', {
            opacity: 0,
            y: 10,
            stagger: 0.055,
            duration: 0.35,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          }),
        this.element.nativeElement,
      );
      destroy.onDestroy(() => animation.revert());
    });
  }

  jumpToShare(): void {
    this.element.nativeElement
      .querySelector('#share-card')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}
