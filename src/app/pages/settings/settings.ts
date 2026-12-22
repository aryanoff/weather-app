import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Weather } from '../../services/weather';
import { Theme, ThemeMode } from '../../services/theme';
import { Location } from '../../services/location';
import { NativeNotifications } from '../../services/native-notifications';
import { SavedCities } from '../../services/saved-cities';
import { DEFAULT_LOCATION } from '../../constants/weather-api';
import { TemperatureUnit, WindUnit } from '../../models/weather.models';
import { FancySelect, SelectOption } from '../../components/fancy-select/fancy-select';

@Component({
  selector: 'app-settings-page',
  imports: [RouterLink, FancySelect],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class SettingsPage {
  readonly weather = inject(Weather);
  readonly theme = inject(Theme);
  readonly location = inject(Location);
  readonly nativeNotifs = inject(NativeNotifications);
  readonly saved = inject(SavedCities);
  readonly confirmation = signal('');

  readonly themeOptions: SelectOption[] = [
    { value: 'light', label: 'Light', swatch: 'linear-gradient(135deg,#fff3a1,#f59e0b)', hint: 'Bright daylight canvas' },
    { value: 'dark', label: 'Dark', swatch: 'linear-gradient(135deg,#4f46e5,#1e1b4b)', hint: 'Low-glare night mode' },
    { value: 'system', label: 'Follow system', swatch: 'linear-gradient(135deg,#fbbf24 50%,#4338ca 50%)', hint: 'Matches device preference' },
  ];

  readonly temperatureOptions: SelectOption[] = [
    { value: 'celsius', label: 'Celsius', badge: '°C' },
    { value: 'fahrenheit', label: 'Fahrenheit', badge: '°F' },
  ];

  readonly windOptions: SelectOption[] = [
    { value: 'km/h', label: 'Kilometers per hour', badge: 'km/h' },
    { value: 'mph', label: 'Miles per hour', badge: 'mph' },
    { value: 'm/s', label: 'Meters per second', badge: 'm/s' },
  ];

  readonly precipOptions: SelectOption[] = [
    { value: 'mm', label: 'Millimetres', badge: 'mm' },
    { value: 'in', label: 'Inches', badge: 'in' },
  ];

  readonly clockOptions: SelectOption[] = [
    { value: '12h', label: '12-hour', badge: 'AM/PM' },
    { value: '24h', label: '24-hour', badge: '24H' },
  ];

  readonly refreshOptions: SelectOption[] = [
    { value: '15', label: '15 minutes', badge: 'Fast' },
    { value: '30', label: '30 minutes' },
    { value: '60', label: '1 hour' },
    { value: '180', label: '3 hours', badge: 'Saver' },
  ];

  readonly cityOptions = computed<SelectOption[]>(() => {
    const items: SelectOption[] = [
      { value: 'kanpur', label: 'Kanpur', hint: 'Default location', badge: 'IN' },
    ];
    const seen = new Set<string>(['kanpur']);
    for (const city of this.saved.cities()) {
      const key = this.saved.key(city.location);
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        value: key,
        label: city.location.name,
        hint: city.location.country ?? '',
      });
    }
    return items;
  });

  readonly selectedCityValue = computed(() =>
    this.saved.contains(this.location.selectedLocation())
      ? this.saved.key(this.location.selectedLocation())
      : '',
  );

  selectDefault(key: string): void {
    const city = this.saved.cities().find((item) => this.saved.key(item.location) === key);
    if (city) this.location.selectLocation(city.location);
    else if (key === 'kanpur') this.location.selectLocation(DEFAULT_LOCATION);
  }
  themeMode(value: string): void {
    this.theme.setMode(value as ThemeMode);
  }
  temperature(value: string): void {
    this.weather.setTemperatureUnit(value as TemperatureUnit);
  }
  wind(value: string): void {
    this.weather.setWindUnit(value as WindUnit);
  }
  setPrecipitation(value: string): void {
    this.weather.setPreference('precipitationUnit', value as 'mm' | 'in');
  }
  setClock(value: string): void {
    this.weather.setPreference('clockFormat', value as '12h' | '24h');
  }
  setRefresh(value: string): void {
    this.weather.setPreference('refreshInterval', Number(value));
  }
  async toggleNotifications(checked: boolean): Promise<void> {
    if (checked) {
      await this.nativeNotifs.requestPermissionAndEnable();
    } else {
      await this.nativeNotifs.disableNotifications();
    }
  }
  async sendSampleAlert(): Promise<void> {
    await this.nativeNotifs.sendTestNotification();
  }
  clear(): void {
    this.weather.clearCache();
    this.weather.refresh();
    this.confirmation.set('Weather cache cleared. Fresh data requested.');
  }
  reset(): void {
    this.weather.resetPreferences();
    this.theme.setMode('light');
    this.location.selectLocation(DEFAULT_LOCATION);
    this.confirmation.set('Preferences restored to defaults.');
  }
}
