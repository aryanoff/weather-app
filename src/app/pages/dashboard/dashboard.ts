import { Component, DestroyRef, ElementRef, afterNextRender, inject } from '@angular/core';
import { Weather } from '../../services/weather';
import { AirQuality } from '../../components/air-quality/air-quality';
import { CurrentWeather } from '../../components/current-weather/current-weather';
import { OtherCities } from '../../components/other-cities/other-cities';
import { ShareForecast } from '../../components/share-forecast/share-forecast';
import { SunTracker } from '../../components/sun-tracker/sun-tracker';
import { TemperatureChart } from '../../components/temperature-chart/temperature-chart';
import { WeatherHighlights } from '../../components/weather-highlights/weather-highlights';

@Component({
  imports: [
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
  private readonly element = inject(ElementRef<HTMLElement>);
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
}
