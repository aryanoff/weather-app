import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Capacitor } from '@capacitor/core';
import { Observable, map, of, timeout } from 'rxjs';

import { DEFAULT_LOCATION, GEOCODING_API_URL } from '../constants/weather-api';
import { GeocodingResponse, WeatherLocation } from '../models/weather.models';
import { Storage } from './storage';

const LOCATION_KEY = 'weather-location';
const REVERSE_GEOCODE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

interface ReverseGeocodeResponse {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
  countryCode?: string;
}

@Injectable({ providedIn: 'root' })
export class Location {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(Storage);
  private readonly document = inject(DOCUMENT);
  private autoDetectStarted = false;

  private readonly location = signal(this.restoreLocation());
  readonly selectedLocation = this.location.asReadonly();
  readonly isAutoLocating = signal(false);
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

  async autoDetectOnLaunch(): Promise<void> {
    if (this.autoDetectStarted) return;
    this.autoDetectStarted = true;

    const navigator = this.document.defaultView?.navigator;
    if (!navigator || navigator.onLine === false) return;

    const initialLocation = this.selectedLocation();
    this.isAutoLocating.set(true);

    try {
      let detected: WeatherLocation | null = null;
      if (Capacitor.isNativePlatform()) {
        detected = await this.autoDetectNative();
      } else {
        detected = await this.autoDetectWeb(navigator);
      }

      if (detected && this.selectedLocation() === initialLocation) {
        this.selectLocation(detected, false);
      }
    } catch {
      // Keep the restored/default city silently when startup detection fails.
    } finally {
      this.isAutoLocating.set(false);
    }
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

    const coords = await this.getWebPosition(navigator, true);
    return this.resolveCityName(coords.latitude, coords.longitude);
  }

  private async autoDetectWeb(navigator: Navigator): Promise<WeatherLocation | null> {
    if (!navigator.geolocation) {
      this.locationPermission.set('unsupported');
      return null;
    }

    if (navigator.permissions?.query) {
      try {
        const perm = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
        if (perm.state === 'denied') {
          this.locationPermission.set('denied');
          return null;
        }
      } catch {
        // Proceed with getCurrentPosition on browsers that reject permissions.query.
      }
    }

    try {
      const coords = await this.getWebPosition(navigator, false);
      return await this.resolveCityName(coords.latitude, coords.longitude);
    } catch {
      return null;
    }
  }

  private getWebPosition(
    navigator: Navigator,
    surfaceError: boolean,
  ): Promise<GeolocationCoordinates> {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          this.locationPermission.set('granted');
          resolve(coords);
        },
        (error) => {
          if (error.code === 1) this.locationPermission.set('denied');
          if (!surfaceError) {
            reject(error);
            return;
          }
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

  private async autoDetectNative(): Promise<WeatherLocation | null> {
    const { Geolocation } = await import('@capacitor/geolocation');
    try {
      let status = await Geolocation.checkPermissions();
      const alreadyDenied =
        status.location === 'denied' && status.coarseLocation === 'denied';
      if (alreadyDenied) {
        this.locationPermission.set('denied');
        return null;
      }

      if (status.location !== 'granted' && status.coarseLocation !== 'granted') {
        status = await Geolocation.requestPermissions({
          permissions: ['location', 'coarseLocation'],
        });
      }

      const hasPrecise = status.location === 'granted';
      const hasApprox = status.coarseLocation === 'granted';
      if (!hasPrecise && !hasApprox) {
        this.locationPermission.set('denied');
        return null;
      }

      this.locationPermission.set(hasPrecise ? 'granted' : 'approximate');
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: hasPrecise,
        timeout: 12000,
        maximumAge: 60000,
      });

      return await this.resolveCityName(position.coords.latitude, position.coords.longitude);
    } catch (error: unknown) {
      const lower = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
      if (lower.includes('disabled') || lower.includes('location services')) {
        this.locationPermission.set('disabled');
      } else if (lower.includes('denied')) {
        this.locationPermission.set('denied');
      }
      return null;
    }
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

      return await this.resolveCityName(position.coords.latitude, position.coords.longitude);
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

  private async resolveCityName(latitude: number, longitude: number): Promise<WeatherLocation> {
    const fallback: WeatherLocation = { name: 'Current Location', latitude, longitude };
    const fetchFn = this.document.defaultView?.fetch;
    if (typeof fetchFn !== 'function') return fallback;

    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;

    try {
      const url = `${REVERSE_GEOCODE_URL}?latitude=${encodeURIComponent(latitude.toFixed(4))}&longitude=${encodeURIComponent(longitude.toFixed(4))}&localityLanguage=en`;
      const response = await fetchFn(url, { signal: controller?.signal });
      if (!response.ok) return fallback;

      const data = (await response.json()) as ReverseGeocodeResponse;
      const city = data.city?.trim() || data.locality?.trim() || data.principalSubdivision?.trim();
      if (!city) return fallback;

      return {
        name: city,
        latitude,
        longitude,
        admin1: data.principalSubdivision?.trim() || undefined,
        country: data.countryName?.trim() || undefined,
        countryCode: data.countryCode?.trim() || undefined,
      };
    } catch {
      return fallback;
    } finally {
      if (timer) clearTimeout(timer);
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
