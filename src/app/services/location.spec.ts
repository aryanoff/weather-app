import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_LOCATION, GEOCODING_API_URL } from '../constants/weather-api';
import { Location } from './location';

describe('Location', () => {
  let service: Location;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(Location);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('defaults to Kanpur when no location is saved', () => {
    expect(service.selectedLocation().name).toBe(DEFAULT_LOCATION.name);
    expect(service.locationLabel()).toBe('Kanpur, India');
  });

  it('skips geocoding calls for short queries (< 3 chars)', () => {
    let emitted: unknown[] = [];
    service.searchCities('Ka').subscribe((results) => (emitted = results));
    httpMock.expectNone(GEOCODING_API_URL);
    expect(emitted).toEqual([]);
  });

  it('rejects invalid coordinates', () => {
    expect(() => service.selectLocation({ name: 'Bad', latitude: 999, longitude: 0 })).toThrow();
  });

  it('does not persist precise coordinates for an ephemeral location', () => {
    service.selectLocation(DEFAULT_LOCATION);
    const saved = localStorage.getItem('weather-location');
    service.selectLocation(
      { name: 'Current Location', latitude: 11.12345, longitude: 22.54321 },
      false,
    );
    expect(service.selectedLocation().name).toBe('Current Location');
    expect(localStorage.getItem('weather-location')).toBe(saved);
  });

  it('auto-detects device location on launch with reverse geocoding without overwriting saved city', async () => {
    const savedBefore = localStorage.getItem('weather-location');
    const origGeo = navigator.geolocation;
    const origFetch = globalThis.fetch;

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (ok: PositionCallback) =>
          ok({
            coords: { latitude: 26.8467, longitude: 80.9462 } as GeolocationCoordinates,
            timestamp: Date.now(),
          } as GeolocationPosition),
      },
    });
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          city: 'Lucknow',
          principalSubdivision: 'Uttar Pradesh',
          countryName: 'India',
          countryCode: 'IN',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )) as typeof fetch;

    try {
      await service.autoDetectOnLaunch();
      expect(service.selectedLocation().name).toBe('Lucknow');
      expect(service.selectedLocation().country).toBe('India');
      expect(service.locationPermission()).toBe('granted');
      expect(localStorage.getItem('weather-location')).toBe(savedBefore);
    } finally {
      Object.defineProperty(navigator, 'geolocation', { configurable: true, value: origGeo });
      globalThis.fetch = origFetch;
    }
  });

  it('stays silent on launch when geolocation permission is denied', async () => {
    const origGeo = navigator.geolocation;
    const origPerms = navigator.permissions;
    const getPos = vi.fn();

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: getPos },
    });
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: async () => ({ state: 'denied' }) },
    });

    try {
      await service.autoDetectOnLaunch();
      expect(getPos).not.toHaveBeenCalled();
      expect(service.locationPermission()).toBe('denied');
      expect(service.selectedLocation().name).toBe(DEFAULT_LOCATION.name);
    } finally {
      Object.defineProperty(navigator, 'geolocation', { configurable: true, value: origGeo });
      Object.defineProperty(navigator, 'permissions', { configurable: true, value: origPerms });
    }
  });
});
