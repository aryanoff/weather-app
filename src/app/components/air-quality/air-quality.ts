import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowUpRight, LucideWind } from '@lucide/angular';
import { AirQuality as AirQualityService } from '../../services/air-quality';
import { formatNumber } from '../../utils/weather.utils';

@Component({
  selector: 'app-air-quality',
  imports: [RouterLink, LucideArrowUpRight, LucideWind],
  templateUrl: './air-quality.html',
  styleUrl: './air-quality.scss',
})
export class AirQuality {
  readonly air = inject(AirQualityService);
  readonly format = formatNumber;
  readonly category = computed(() => {
    const value = this.air.current()?.us_aqi;
    if (value == null) return { text: 'Unavailable', color: 'var(--text-secondary)' };
    if (value <= 50) return { text: 'Good', color: '#20a36a' };
    if (value <= 100) return { text: 'Moderate', color: '#d79b20' };
    if (value <= 150) return { text: 'Unhealthy for sensitive groups', color: '#e0782d' };
    if (value <= 200) return { text: 'Unhealthy', color: '#e14f55' };
    if (value <= 300) return { text: 'Very unhealthy', color: '#9752b7' };
    return { text: 'Hazardous', color: '#9f2548' };
  });
  readonly gauge = computed(
    () => Math.min(1, Math.max(0, (this.air.current()?.us_aqi ?? 0) / 300)) * 100,
  );
  readonly pollutants = computed(() => {
    const data = this.air.current();
    const units = this.air.response()?.current_units;
    return [
      { name: 'PM2.5', value: data?.pm2_5, unit: units?.pm2_5 },
      { name: 'PM10', value: data?.pm10, unit: units?.pm10 },
      { name: 'Ozone', value: data?.ozone, unit: units?.ozone },
      { name: 'Nitrogen dioxide', value: data?.nitrogen_dioxide, unit: units?.nitrogen_dioxide },
      { name: 'Carbon monoxide', value: data?.carbon_monoxide, unit: units?.carbon_monoxide },
      { name: 'Sulphur dioxide', value: data?.sulphur_dioxide, unit: units?.sulphur_dioxide },
      { name: 'Dust', value: data?.dust, unit: units?.dust },
    ];
  });
}
