export type WeatherValue = number | null;
export type TemperatureUnit = 'celsius' | 'fahrenheit';
export type WindUnit = 'km/h' | 'mph' | 'm/s';

export interface WeatherLocation {
  id?: number;
  name: string;
  admin1?: string;
  country?: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface CurrentWeather {
  time: string;
  interval: number;
  temperature_2m: WeatherValue;
  relative_humidity_2m: WeatherValue;
  apparent_temperature: WeatherValue;
  is_day: WeatherValue;
  precipitation: WeatherValue;
  rain: WeatherValue;
  showers: WeatherValue;
  snowfall: WeatherValue;
  weather_code: WeatherValue;
  cloud_cover: WeatherValue;
  pressure_msl: WeatherValue;
  surface_pressure: WeatherValue;
  wind_speed_10m: WeatherValue;
  wind_direction_10m: WeatherValue;
  wind_gusts_10m: WeatherValue;
  uv_index: WeatherValue;
  visibility: WeatherValue;
  dew_point_2m?: WeatherValue;
  snow_depth?: WeatherValue;
  cloud_cover_low?: WeatherValue;
  cloud_cover_mid?: WeatherValue;
  cloud_cover_high?: WeatherValue;
  shortwave_radiation?: WeatherValue;
}

export interface HourlyForecast {
  time: string;
  temperature_2m: WeatherValue;
  relative_humidity_2m: WeatherValue;
  apparent_temperature: WeatherValue;
  precipitation_probability: WeatherValue;
  precipitation: WeatherValue;
  weather_code: WeatherValue;
  wind_speed_10m: WeatherValue;
  wind_direction_10m: WeatherValue;
  wind_gusts_10m: WeatherValue;
  uv_index: WeatherValue;
  visibility: WeatherValue;
  is_day: WeatherValue;
  pressure_msl: WeatherValue;
  cloud_cover: WeatherValue;
  dew_point_2m?: WeatherValue;
  rain?: WeatherValue;
  showers?: WeatherValue;
  snowfall?: WeatherValue;
  snow_depth?: WeatherValue;
  surface_pressure?: WeatherValue;
  cloud_cover_low?: WeatherValue;
  cloud_cover_mid?: WeatherValue;
  cloud_cover_high?: WeatherValue;
  shortwave_radiation?: WeatherValue;
  shortwave_radiation_instant?: WeatherValue;
  uv_index_clear_sky?: WeatherValue;
}

export type HourlyWeather = { [Field in keyof HourlyForecast]: HourlyForecast[Field][] };

export interface ForecastDay {
  time: string;
  weather_code: WeatherValue;
  temperature_2m_max: WeatherValue;
  temperature_2m_min: WeatherValue;
  apparent_temperature_max: WeatherValue;
  apparent_temperature_min: WeatherValue;
  sunrise: string | null;
  sunset: string | null;
  daylight_duration: WeatherValue;
  sunshine_duration: WeatherValue;
  uv_index_max: WeatherValue;
  precipitation_sum: WeatherValue;
  rain_sum: WeatherValue;
  showers_sum: WeatherValue;
  snowfall_sum: WeatherValue;
  precipitation_hours: WeatherValue;
  precipitation_probability_max: WeatherValue;
  wind_speed_10m_max: WeatherValue;
  wind_gusts_10m_max: WeatherValue;
  wind_direction_10m_dominant: WeatherValue;
  relative_humidity_2m_mean?: WeatherValue;
  pressure_msl_mean?: WeatherValue;
  uv_index_clear_sky_max?: WeatherValue;
  shortwave_radiation_sum?: WeatherValue;
  moonrise?: string | null;
  moonset?: string | null;
  moon_phase?: WeatherValue;
}

export type DailyWeather = { [Field in keyof ForecastDay]: ForecastDay[Field][] };
export type CurrentWeatherUnits = { [Field in keyof CurrentWeather]?: string };
export type HourlyWeatherUnits = { [Field in keyof HourlyForecast]?: string };
export type DailyWeatherUnits = { [Field in keyof ForecastDay]?: string };

export interface WeatherResponse {
  latitude: number;
  longitude: number;
  elevation?: number;
  generationtime_ms?: number;
  utc_offset_seconds: number;
  timezone: string;
  timezone_abbreviation?: string;
  current: CurrentWeather;
  current_units: CurrentWeatherUnits;
  hourly: HourlyWeather;
  hourly_units: HourlyWeatherUnits;
  daily: DailyWeather;
  daily_units: DailyWeatherUnits;
}

export interface WeatherCondition {
  code: number | null;
  label: string;
  icon: string;
}

export interface WeatherPreferences {
  temperatureUnit: TemperatureUnit;
  windUnit: WindUnit;
  precipitationUnit?: 'mm' | 'in';
  clockFormat?: '12h' | '24h';
  refreshInterval?: number;
  animations?: boolean;
  reducedMotion?: boolean;
  notifications?: boolean;
  uiSounds?: boolean;
}

export interface GeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  country_code?: string;
  country?: string;
  admin1?: string;
  admin2?: string;
  admin3?: string;
  admin4?: string;
  population?: number;
  elevation?: number;
  feature_code?: string;
  postcodes?: string[];
}

export interface GeocodingResponse {
  results?: GeocodingResult[];
  generationtime_ms?: number;
}

export interface AirQualityCurrent {
  time: string;
  interval: number;
  us_aqi: WeatherValue;
  european_aqi: WeatherValue;
  pm10: WeatherValue;
  pm2_5: WeatherValue;
  carbon_monoxide: WeatherValue;
  nitrogen_dioxide: WeatherValue;
  sulphur_dioxide: WeatherValue;
  ozone: WeatherValue;
  dust: WeatherValue;
  uv_index: WeatherValue;
}

export interface AirQualityResponse {
  latitude: number;
  longitude: number;
  utc_offset_seconds: number;
  timezone: string;
  timezone_abbreviation?: string;
  current: AirQualityCurrent;
  current_units: { [Field in keyof AirQualityCurrent]?: string };
}
