import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_LOCATION, FORECAST_API_URL } from '../constants/weather-api';
import { WeatherResponse } from '../models/weather.models';
import { Weather } from './weather';
import { vi } from 'vitest';

function buildMockWeatherResponse(overrides: Partial<WeatherResponse> = {}): WeatherResponse {
  return {
    latitude: 26.45,
    longitude: 80.33,
    utc_offset_seconds: 19800,
    timezone: 'Asia/Kolkata',
    current: {
      time: '2026-12-19T21:15',
      interval: 900,
      temperature_2m: 15,
      relative_humidity_2m: 61,
      apparent_temperature: 13,
      is_day: 0,
      precipitation: 0,
      rain: 0,
      showers: 0,
      snowfall: 0,
      weather_code: 1,
      cloud_cover: 49,
      pressure_msl: 1021,
      surface_pressure: 1005,
      wind_speed_10m: 8.2,
      wind_direction_10m: 319,
      wind_gusts_10m: 14.8,
      uv_index: 0,
      visibility: 6280,
    },
    current_units: {
      temperature_2m: '°C',
      relative_humidity_2m: '%',
      wind_speed_10m: 'km/h',
      visibility: 'm',
    },
    hourly: {
      time: ['2026-12-19T21:00'],
      temperature_2m: [15],
      relative_humidity_2m: [61],
      apparent_temperature: [13],
      precipitation_probability: [0],
      precipitation: [0],
      weather_code: [1],
      wind_speed_10m: [8.2],
      wind_direction_10m: [319],
      wind_gusts_10m: [14.8],
      uv_index: [0],
      visibility: [6280],
      is_day: [0],
      pressure_msl: [1021],
      cloud_cover: [49],
    },
    hourly_units: {},
    daily: {
      time: ['2026-12-19'],
      weather_code: [1],
      temperature_2m_max: [22],
      temperature_2m_min: [10],
      apparent_temperature_max: [21],
      apparent_temperature_min: [9],
      sunrise: ['2026-12-19T06:58'],
      sunset: ['2026-12-19T17:20'],
      daylight_duration: [37320],
      sunshine_duration: [30000],
      uv_index_max: [4.2],
      precipitation_sum: [0],
      rain_sum: [0],
      showers_sum: [0],
      snowfall_sum: [0],
      precipitation_hours: [0],
      precipitation_probability_max: [0],
      wind_speed_10m_max: [12],
      wind_gusts_10m_max: [20],
      wind_direction_10m_dominant: [315],
    },
    daily_units: {},
    ...overrides,
  };
}

describe('Weather', () => {
  let service: Weather;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(Weather);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('loads default Kanpur weather data and exposes reactive signals', () => {
    TestBed.flushEffects();
    const req = httpMock.expectOne((r) => r.url === FORECAST_API_URL);
    expect(req.request.params.get('latitude')).toBe(DEFAULT_LOCATION.latitude.toString());
    expect(req.request.params.get('longitude')).toBe(DEFAULT_LOCATION.longitude.toString());
    expect(req.request.params.get('timezone')).toBe('auto');

    req.flush(buildMockWeatherResponse());

    expect(service.isLoading()).toBe(false);
    expect(service.errorMessage()).toBeNull();
    expect(service.currentWeather()?.temperature_2m).toBe(15);
    expect(service.currentWeather()?.relative_humidity_2m).toBe(61);
    expect(service.lastUpdated()).toBeInstanceOf(Date);
  });

  it('caches responses and prevents stale data when switching cities', () => {
    TestBed.flushEffects();
    const kanpurReq = httpMock.expectOne((r) => r.url === FORECAST_API_URL);
    kanpurReq.flush(buildMockWeatherResponse());
    expect(service.currentWeather()?.temperature_2m).toBe(15);

    service.setLocation({
      name: 'London',
      country: 'United Kingdom',
      latitude: 51.5072,
      longitude: -0.1276,
      timezone: 'Europe/London',
    });
    TestBed.flushEffects();

    // Immediately invalidates Kanpur data while London loads.
    expect(service.currentWeather()).toBeNull();
    expect(service.isLoading()).toBe(true);

    const londonReq = httpMock.expectOne((r) => r.url === FORECAST_API_URL);
    londonReq.flush(
      buildMockWeatherResponse({
        timezone: 'Europe/London',
        current: { ...buildMockWeatherResponse().current, temperature_2m: 7 },
      }),
    );
    expect(service.currentWeather()?.temperature_2m).toBe(7);

    // Switching back to Kanpur uses the in-memory cache without a new HTTP call.
    service.setLocation(DEFAULT_LOCATION);
    TestBed.flushEffects();
    httpMock.expectNone(FORECAST_API_URL);
    expect(service.currentWeather()?.temperature_2m).toBe(15);
  });

  it('surfaces a friendly error message on HTTP 429 rate limit', () => {
    TestBed.flushEffects();
    const req = httpMock.expectOne((r) => r.url === FORECAST_API_URL);
    req.flush('Too Many Requests', { status: 429, statusText: 'Too Many Requests' });

    expect(service.isLoading()).toBe(false);
    expect(service.errorMessage()).toContain('request limit');
  });

  it('cancels an obsolete request when a different city is selected', () => {
    TestBed.flushEffects();
    const obsolete = httpMock.expectOne((request) => request.url === FORECAST_API_URL);
    service.setLocation({ name: 'London', latitude: 51.5, longitude: -0.12 });
    TestBed.flushEffects();
    expect(obsolete.cancelled).toBe(true);
    const replacement = httpMock.expectOne((request) => request.url === FORECAST_API_URL);
    replacement.flush(buildMockWeatherResponse({ timezone: 'Europe/London' }));
    expect(service.selectedLocation().name).toBe('London');
    expect(service.response()?.timezone).toBe('Europe/London');
  });

  it('deduplicates in-flight forecasts and fetches again after the cache expires', () => {
    TestBed.flushEffects();
    service.getForecast(DEFAULT_LOCATION).subscribe();
    httpMock
      .expectOne((request) => request.url === FORECAST_API_URL)
      .flush(buildMockWeatherResponse());
    const time = Date.now();
    const clock = vi.spyOn(Date, 'now');
    try {
      clock.mockReturnValue(time + 14 * 60000);
      service.getForecast(DEFAULT_LOCATION).subscribe();
      httpMock.expectNone(FORECAST_API_URL);
      clock.mockReturnValue(time + 16 * 60000);
      service.getForecast(DEFAULT_LOCATION).subscribe();
      httpMock
        .expectOne((request) => request.url === FORECAST_API_URL)
        .flush(buildMockWeatherResponse());
    } finally {
      clock.mockRestore();
    }
  });

  it('persists temperature and wind unit preferences', () => {
    TestBed.flushEffects();
    httpMock.expectOne((r) => r.url === FORECAST_API_URL).flush(buildMockWeatherResponse());

    service.setTemperatureUnit('fahrenheit');
    service.setWindUnit('mph');

    expect(service.temperatureUnit()).toBe('fahrenheit');
    expect(service.windUnit()).toBe('mph');
    expect(JSON.parse(localStorage.getItem('weather-units') ?? '{}')).toEqual({
      temperatureUnit: 'fahrenheit',
      windUnit: 'mph',
    });
  });
});
