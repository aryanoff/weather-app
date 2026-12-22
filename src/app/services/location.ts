import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Capacitor } from '@capacitor/core';
import { Observable, map, of, timeout } from 'rxjs';

import { DEFAULT_LOCATION, GEOCODING_API_URL } from '../constants/weather-api';
import { GeocodingResponse, WeatherLocation } from '../models/weather.models';
import { Storage } from './storage';

const LOCATION_KEY = 'weather-location';

@Injectable({ providedIn: 'root' })
export class Location {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(Storage);
  private readonly document = inject(DOCUMENT);

  private readonly location = signal(this.restoreLocation());
  readonly selectedLocation = this.location.asReadonly();
  readonly locationPermission = signal<
    'prompt' | 'granted' | 'approximate' | 'denied' | 'disabled' | 'unsupported'
  >('prompt');
  readonly locationLabel = computed(() => {
    const location = this.selectedLocation();
    return [location.name, location.country].filter(Boolean).join(', ');
  });

  selectLocation(location: WeatherLocation, persist = true): void {
    if (!this.isValidLocation(location)) {
      throw new Error('This location has invalid coordinates.');
    }

    this.location.set(location);

    if (persist) {
      this.storage.write(LOCATION_KEY, location);
    }
  }

  searchCities(query: string): Observable<WeatherLocation[]> {
    const name = query.trim();

    if (name.length < 3) {
      return of([]);
    }

    const params = new HttpParams()
      .set('name', name)
      .set('count', '10')
      .set('language', 'en')
      .set('format', 'json');

    return this.http.get<GeocodingResponse>(GEOCODING_API_URL, { params }).pipe(
      timeout(10000),
      map((response) =>
        (response.results ?? [])
          .map((result): WeatherLocation => ({
            id: result.id,
            name: result.name,
            latitude: result.latitude,
            longitude: result.longitude,
            admin1: result.admin1,
            country: result.country,
            countryCode: result.country_code,
            timezone: result.timezone,
          }))
          .filter((location) => this.isValidLocation(location)),
      ),
    );
  }

  async useCurrentLocation(): Promise<WeatherLocation> {
    const navigator = this.document.defaultView?.navigator;

    if (navigator?.onLine === false) {
      throw new Error('You are offline. Reconnect to use your location.');
    }

    if (Capacitor.isNativePlatform()) {
      return this.useNativeLocation();
    }

    if (!navigator?.geolocation) {
      this.locationPermission.set('unsupported');
      throw new Error('Location is unavailable in this browser.');
    }

    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          this.locationPermission.set('granted');
          resolve({
            name: 'Current Location',
            latitude: coords.latitude,
            longitude: coords.longitude,
          });
        },
        (error) => {
          if (error.code === 1) this.locationPermission.set('denied');
          const messages: Record<number, string> = {
            1: 'Location permission was denied. Search for a city instead.',
            2: 'Your current location could not be determined.',
            3: 'The location request timed out. Please try again.',
          };

          reject(new Error(messages[error.code] ?? 'Current location is unavailable.'));
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
      );
    });
  }

  private async useNativeLocation(): Promise<WeatherLocation> {
    const { Geolocation } = await import('@capacitor/geolocation');
    try {
      let status = await Geolocation.checkPermissions();
      if (status.location !== 'granted' && status.coarseLocation !== 'granted') {
        status = await Geolocation.requestPermissions({
          permissions: ['location', 'coarseLocation'],
        });
      }

      const hasPrecise = status.location === 'granted';
      const hasApprox = status.coarseLocation === 'granted';
      if (!hasPrecise && !hasApprox) {
        this.locationPermission.set('denied');
        throw new Error(
          'Location permission denied. Enable it in Android Settings or search for a city.',
        );
      }

      this.locationPermission.set(hasPrecise ? 'granted' : 'approximate');
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: hasPrecise,
        timeout: 12000,
        maximumAge: 60000,
      });

      return {
        name: 'Current Location',
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error ?? '');
      const lower = msg.toLowerCase();
      if (lower.includes('disabled') || lower.includes('location services')) {
        this.locationPermission.set('disabled');
        throw new Error('Location services (GPS) are turned off. Enable them and tap retry.');
      }
      if (lower.includes('denied')) {
        this.locationPermission.set('denied');
        throw new Error(
          'Location permission denied. Enable it in Android Settings or search for a city.',
        );
      }
      if (lower.includes('timeout')) {
        throw new Error('Location request timed out. Move near a window or search for a city.');
      }
      throw new Error(msg || 'Current location is unavailable. Please try again.');
    }
  }

  private restoreLocation(): WeatherLocation {
    const saved = this.storage.read<WeatherLocation>(LOCATION_KEY);
    return saved && this.isValidLocation(saved) ? saved : DEFAULT_LOCATION;
  }

  private isValidLocation(location: WeatherLocation): boolean {
    return (
      typeof location.name === 'string' &&
      location.name.trim().length > 0 &&
      Number.isFinite(location.latitude) &&
      Math.abs(location.latitude) <= 90 &&
      Number.isFinite(location.longitude) &&
      Math.abs(location.longitude) <= 180
    );
  }
}
