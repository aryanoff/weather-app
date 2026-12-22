import { HttpClient, HttpParams } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, of, switchMap, tap, timeout } from 'rxjs';
import { DEFAULT_LOCATION, FORECAST_API_URL } from '../constants/weather-api';
import { WeatherLocation } from '../models/weather.models';
import { Storage } from './storage';

export interface SavedCity {
  location: WeatherLocation;
  favorite: boolean;
  pinned?: boolean;
}
interface CityPreview {
  timezone: string;
  current?: { temperature_2m: number | null; weather_code: number | null; is_day: number | null };
  daily?: { temperature_2m_max: (number | null)[]; temperature_2m_min: (number | null)[] };
}
const DEFAULT_CITIES: SavedCity[] = [
  { location: DEFAULT_LOCATION, favorite: true },
  {
    location: {
      name: 'New Delhi',
      admin1: 'Delhi',
      country: 'India',
      latitude: 28.6139,
      longitude: 77.209,
      timezone: 'Asia/Kolkata',
    },
    favorite: false,
  },
  {
    location: {
      name: 'Mumbai',
      admin1: 'Maharashtra',
      country: 'India',
      latitude: 19.076,
      longitude: 72.8777,
      timezone: 'Asia/Kolkata',
    },
    favorite: false,
  },
  {
    location: {
      name: 'London',
      country: 'United Kingdom',
      latitude: 51.5072,
      longitude: -0.1276,
      timezone: 'Europe/London',
    },
    favorite: false,
  },
];
@Injectable({ providedIn: 'root' })
export class SavedCities {
  private readonly storage = inject(Storage);
  private readonly http = inject(HttpClient);
  private readonly list = signal<SavedCity[]>(this.restore());
  readonly cities = this.list.asReadonly();
  readonly favoriteCount = computed(() => this.list().filter((city) => city.favorite).length);
  private readonly previews = signal<Record<string, CityPreview>>({});
  private readonly times = new Map<string, number>();
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  private readonly refreshVersion = signal(0);
  private readonly request = computed(() => ({
    locations: this.cities().map((city) => city.location),
    version: this.refreshVersion(),
  }));
  constructor() {
    const interval = setInterval(
      () => {
        if (!document.hidden && navigator.onLine && !this.isLoading())
          this.refreshVersion.update((value) => value + 1);
      },
      30 * 60 * 1000,
    );
    inject(DestroyRef).onDestroy(() => clearInterval(interval));
    toObservable(this.request)
      .pipe(
        distinctUntilChanged(
          (previous, current) =>
            previous.version === current.version &&
            previous.locations
              .map((location) => this.key(location))
              .sort()
              .join('|') ===
              current.locations
                .map((location) => this.key(location))
                .sort()
                .join('|'),
        ),
        switchMap(({ locations }) => {
          const now = Date.now();
          const missing = locations.filter(
            (city) => now - (this.times.get(this.key(city)) ?? 0) >= 1800000,
          );
          if (!missing.length) {
            this.isLoading.set(false);
            return of(null);
          }
          this.isLoading.set(true);
          this.error.set(null);
          const params = new HttpParams()
            .set('latitude', missing.map((city) => city.latitude).join(','))
            .set('longitude', missing.map((city) => city.longitude).join(','))
            .set('current', 'temperature_2m,weather_code,is_day')
            .set('daily', 'temperature_2m_max,temperature_2m_min')
            .set('forecast_days', 1)
            .set('timezone', 'auto');
          return this.http.get<CityPreview | CityPreview[]>(FORECAST_API_URL, { params }).pipe(
            timeout(15000),
            tap((response) => {
              const rows = Array.isArray(response) ? response : [response];
              const result = { ...this.previews() };
              missing.forEach((city, index) => {
                const row = rows[index];
                if (row?.current) {
                  const key = this.key(city);
                  result[key] = row;
                  this.times.set(key, Date.now());
                }
              });
              this.previews.set(result);
              this.isLoading.set(false);
            }),
            catchError(() => {
              this.isLoading.set(false);
              this.error.set('City previews are temporarily unavailable.');
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe();
  }
  key(location: WeatherLocation): string {
    return location.latitude + ',' + location.longitude;
  }
  preview(location: WeatherLocation): CityPreview | undefined {
    return this.previews()[this.key(location)];
  }
  contains(location: WeatherLocation): boolean {
    return this.cities().some((city) => this.sameCity(city.location, location));
  }
  private sameCity(first: WeatherLocation, second: WeatherLocation): boolean {
    if (this.key(first) === this.key(second) || (first.id != null && first.id === second.id))
      return true;
    return (
      first.name.trim().toLowerCase() === second.name.trim().toLowerCase() &&
      (first.country ?? '').toLowerCase() === (second.country ?? '').toLowerCase() &&
      Math.abs(first.latitude - second.latitude) < 0.2 &&
      Math.abs(first.longitude - second.longitude) < 0.2
    );
  }
  add(location: WeatherLocation): void {
    if (
      !this.contains(location) &&
      location.name !== 'Current Location' &&
      this.cities().length < 12
    )
      this.update([...this.cities(), { location, favorite: false }]);
  }
  remove(location: WeatherLocation): void {
    this.update(this.cities().filter((city) => this.key(city.location) !== this.key(location)));
  }
  toggleFavorite(location: WeatherLocation): void {
    this.update(
      this.cities().map((city) =>
        this.key(city.location) === this.key(location)
          ? { ...city, favorite: !city.favorite }
          : city,
      ),
    );
  }
  togglePin(location: WeatherLocation): void {
    const key = this.key(location);
    const list = this.cities();
    const index = list.findIndex((city) => this.key(city.location) === key);
    if (index < 0) return;
    const target = list[index];
    const nextPinned = !target.pinned;
    const rest = list.filter((_, i) => i !== index);
    const updated: SavedCity = { ...target, pinned: nextPinned };
    if (nextPinned) {
      // Pin straight to the top (above unpinned cities)
      this.update([updated, ...rest]);
    } else {
      // Move just below remaining pinned cities
      const firstUnpinned = rest.findIndex((city) => !city.pinned);
      const insertAt = firstUnpinned < 0 ? rest.length : firstUnpinned;
      rest.splice(insertAt, 0, updated);
      this.update(rest);
    }
  }
  move(index: number, direction: number): void {
    this.reorder(index, index + direction);
  }
  reorder(fromIndex: number, toIndex: number): void {
    const list = this.cities();
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= list.length ||
      toIndex >= list.length
    )
      return;
    const next = [...list];
    const [item] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, item);
    this.update(next);
  }
  refresh(): void {
    if (this.isLoading()) return;
    this.times.clear();
    this.refreshVersion.update((v) => v + 1);
  }
  private update(cities: SavedCity[]): void {
    this.list.set(cities);
    this.storage.write('weather-saved-cities', cities);
  }
  private restore(): SavedCity[] {
    const saved = this.storage.read<SavedCity[]>('weather-saved-cities');
    return Array.isArray(saved)
      ? saved
          .filter(
            (city) =>
              city?.location &&
              typeof city.location.name === 'string' &&
              Number.isFinite(city.location.latitude) &&
              Math.abs(city.location.latitude) <= 90 &&
              Number.isFinite(city.location.longitude) &&
              Math.abs(city.location.longitude) <= 180,
          )
          .slice(0, 12)
      : DEFAULT_CITIES;
  }
}
