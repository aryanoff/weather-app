import {
  CurrentWeather,
  ForecastDay,
  HourlyForecast,
  WeatherLocation,
} from '../models/weather.models';

export const FORECAST_API_URL = 'https://api.open-meteo.com/v1/forecast';
export const GEOCODING_API_URL = 'https://geocoding-api.open-meteo.com/v1/search';
export const AIR_QUALITY_API_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';

export const DEFAULT_LOCATION: WeatherLocation = {
  name: 'Kanpur',
  admin1: 'Uttar Pradesh',
  country: 'India',
  countryCode: 'IN',
  latitude: 26.4499,
  longitude: 80.3319,
  timezone: 'Asia/Kolkata',
};

export const FORECAST_DAYS = 16;
export const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000;
export const FORECAST_TIMEOUT_MS = 15_000;

// Keep dashboard queries compact. Additional series can be requested by detail pages.
export const CURRENT_WEATHER_FIELDS: readonly (keyof CurrentWeather)[] = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'is_day',
  'precipitation',
  'rain',
  'showers',
  'snowfall',
  'weather_code',
  'cloud_cover',
  'pressure_msl',
  'surface_pressure',
  'wind_speed_10m',
  'wind_direction_10m',
  'wind_gusts_10m',
  'uv_index',
  'visibility',
  'dew_point_2m',
  'snow_depth',
  'cloud_cover_low',
  'cloud_cover_mid',
  'cloud_cover_high',
  'shortwave_radiation',
];

export const HOURLY_WEATHER_FIELDS: readonly (keyof HourlyForecast)[] = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'precipitation_probability',
  'precipitation',
  'weather_code',
  'wind_speed_10m',
  'wind_direction_10m',
  'wind_gusts_10m',
  'uv_index',
  'visibility',
  'is_day',
  'pressure_msl',
  'cloud_cover',
];

export const DAILY_WEATHER_FIELDS: readonly (keyof ForecastDay)[] = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'apparent_temperature_max',
  'apparent_temperature_min',
  'sunrise',
  'sunset',
  'daylight_duration',
  'sunshine_duration',
  'uv_index_max',
  'precipitation_sum',
  'rain_sum',
  'showers_sum',
  'snowfall_sum',
  'precipitation_hours',
  'precipitation_probability_max',
  'wind_speed_10m_max',
  'wind_gusts_10m_max',
  'wind_direction_10m_dominant',
  'relative_humidity_2m_mean',
  'pressure_msl_mean',
  'moonrise',
  'moonset',
  'moon_phase',
];
