import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FORECAST_API_URL } from '../../constants/weather-api';
import { WeatherResponse } from '../../models/weather.models';
import { CurrentWeather } from './current-weather';
import { Weather } from '../../services/weather';

const mockForecast: WeatherResponse = {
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
};

describe('CurrentWeather', () => {
  let fixture: ComponentFixture<CurrentWeather>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [CurrentWeather],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    TestBed.inject(Weather).setPreference('animations', false);
    fixture = TestBed.createComponent(CurrentWeather);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('renders a loading skeleton before data arrives and then displays live metrics', async () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.hero-skeleton')).toBeTruthy();

    const req = httpMock.expectOne((r) => r.url === FORECAST_API_URL);
    req.flush(mockForecast);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(element.querySelector('.temp-num')?.textContent?.trim()).toBe('15');
    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Mainly clear');
    expect(element.querySelector('.stats-cta')).toBeTruthy();
    expect(element.textContent).toContain('Updated at');
  });

  it('shows the interactive compass otter empty state with a retry button when the forecast request fails', async () => {
    fixture.detectChanges();
    const req = httpMock.expectOne((r) => r.url === FORECAST_API_URL);
    req.flush('Bad Request', { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-compass-otter')).toBeTruthy();
    expect(element.querySelector('.otter-cta')?.textContent).toContain('Retry');
  });
});
