import { WeatherCondition } from '../models/weather.models';

export type TemperatureUnit = 'celsius' | 'fahrenheit';
export type WindUnit = 'km/h' | 'mph' | 'm/s';

type ConditionStyle = Pick<WeatherCondition, 'label' | 'icon'>;

const weatherCodes: Readonly<Record<number, ConditionStyle>> = {
  0: { label: 'Clear sky', icon: 'clear-day' },
  1: { label: 'Mainly clear', icon: 'clear-day' },
  2: { label: 'Partly cloudy', icon: 'partly-cloudy-day' },
  3: { label: 'Overcast', icon: 'cloudy' },
  45: { label: 'Fog', icon: 'fog' },
  48: { label: 'Freezing fog', icon: 'fog' },
  51: { label: 'Light drizzle', icon: 'drizzle' },
  53: { label: 'Moderate drizzle', icon: 'drizzle' },
  55: { label: 'Heavy drizzle', icon: 'drizzle' },
  56: { label: 'Light freezing drizzle', icon: 'drizzle' },
  57: { label: 'Heavy freezing drizzle', icon: 'drizzle' },
  61: { label: 'Light rain', icon: 'rain' },
  63: { label: 'Moderate rain', icon: 'rain' },
  65: { label: 'Heavy rain', icon: 'rain' },
  66: { label: 'Light freezing rain', icon: 'rain' },
  67: { label: 'Heavy freezing rain', icon: 'rain' },
  71: { label: 'Light snow', icon: 'snow' },
  73: { label: 'Moderate snow', icon: 'snow' },
  75: { label: 'Heavy snow', icon: 'snow' },
  77: { label: 'Snow grains', icon: 'snow' },
  80: { label: 'Light rain showers', icon: 'rain' },
  81: { label: 'Rain showers', icon: 'rain' },
  82: { label: 'Heavy rain showers', icon: 'rain' },
  85: { label: 'Light snow showers', icon: 'snow' },
  86: { label: 'Heavy snow showers', icon: 'snow' },
  95: { label: 'Thunderstorm', icon: 'thunderstorm' },
  96: { label: 'Thunderstorm with hail', icon: 'thunderstorm' },
  99: { label: 'Thunderstorm with heavy hail', icon: 'thunderstorm' },
};

export function getWeatherCondition(
  code: number | null | undefined,
  isDay: boolean | number | null | undefined = true,
): WeatherCondition {
  const style = code == null ? undefined : weatherCodes[code];
  if (!style) {
    return { code: code ?? null, label: 'Conditions unavailable', icon: 'unknown' };
  }

  const icon = isDay === false || isDay === 0 ? style.icon.replace('-day', '-night') : style.icon;
  return { code: code ?? null, label: style.label, icon };
}

function isMeasurement(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function convertTemperature(
  value: number | null | undefined,
  unit: TemperatureUnit,
): number | null {
  if (!isMeasurement(value)) return null;
  return unit === 'fahrenheit' ? (value * 9) / 5 + 32 : value;
}

export function convertWindSpeed(value: number | null | undefined, unit: WindUnit): number | null {
  if (!isMeasurement(value)) return null;

  switch (unit) {
    case 'mph':
      return value / 1.609344;
    case 'm/s':
      return value / 3.6;
    default:
      return value;
  }
}

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (!isMeasurement(value)) return '—';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value);
}

export function temperatureUnitLabel(unit: TemperatureUnit): string {
  return unit === 'fahrenheit' ? '°F' : '°C';
}

export function formatTemperature(
  value: number | null | undefined,
  unit: TemperatureUnit = 'celsius',
  digits = 0,
): string {
  const converted = convertTemperature(value, unit);
  return converted == null
    ? '—'
    : `${formatNumber(converted, digits)}${temperatureUnitLabel(unit)}`;
}

export function formatWindSpeed(
  value: number | null | undefined,
  unit: WindUnit = 'km/h',
  digits = 1,
): string {
  const converted = convertWindSpeed(value, unit);
  return converted == null ? '—' : `${formatNumber(converted, digits)} ${unit}`;
}

export function formatVisibility(value: number | null | undefined): string {
  return isMeasurement(value) ? `${formatNumber(value / 1000, 1)} km` : '—';
}

export function windDirection(value: number | null | undefined): string {
  if (!isMeasurement(value)) return '—';
  const points = [
    'N',
    'NNE',
    'NE',
    'ENE',
    'E',
    'ESE',
    'SE',
    'SSE',
    'S',
    'SSW',
    'SW',
    'WSW',
    'W',
    'WNW',
    'NW',
    'NNW',
  ];
  const angle = ((value % 360) + 360) % 360;
  return points[Math.round(angle / 22.5) % points.length];
}

export function uvCategory(value: number | null | undefined): string {
  if (!isMeasurement(value) || value < 0) return 'Unavailable';
  if (value < 3) return 'Low';
  if (value < 6) return 'Moderate';
  if (value < 8) return 'High';
  if (value < 11) return 'Very high';
  return 'Extreme';
}

function formatInTimezone(
  date: Date,
  timezone: string | null | undefined,
  options: Intl.DateTimeFormatOptions,
): string {
  if (!timezone || !Number.isFinite(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('en-US', { ...options, timeZone: timezone }).format(date);
  } catch {
    return '—';
  }
}

export function formatLocalTime(date: Date, timezone?: string | null, hour12 = true): string {
  return formatInTimezone(date, timezone, { hour: '2-digit', minute: '2-digit', hour12 });
}

export function formatLocalDate(date: Date, timezone?: string | null): string {
  return formatInTimezone(date, timezone, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

// Open-Meteo returns wall-clock timestamps in the requested location's timezone.
// UTC here is a formatting technique that keeps that calendar value unchanged.
export function formatForecastDate(
  localDate: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' },
): string {
  const day = localDate?.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (!day) return '—';
  const date = new Date(`${day}T00:00:00Z`);
  return formatInTimezone(date, 'UTC', options);
}

export function formatForecastTime(localTime: string | null | undefined, hour12 = true): string {
  const dateTime = localTime?.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)?.[0];
  if (!dateTime) return '—';
  return formatInTimezone(new Date(`${dateTime}:00Z`), 'UTC', {
    hour: '2-digit',
    minute: '2-digit',
    hour12,
  });
}

// ISO forecast timestamps use the fixed offset returned with that response.
export function forecastInstant(
  localTime: string | null | undefined,
  offset: number | undefined,
): Date | null {
  if (!localTime || offset == null || !Number.isFinite(offset)) return null;
  const milliseconds = Date.parse(localTime + 'Z') - offset * 1000;
  return Number.isFinite(milliseconds) ? new Date(milliseconds) : null;
}

export function formatApiTime(
  localTime: string | null | undefined,
  offset: number | undefined,
  timezone: string | undefined,
  hour12 = true,
): string {
  const instant = forecastInstant(localTime, offset);
  return instant && timezone
    ? formatLocalTime(instant, timezone, hour12)
    : formatForecastTime(localTime, hour12);
}

export function localDateKey(date: Date, timezone: string | null | undefined): string | null {
  if (!timezone || !Number.isFinite(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    return ['year', 'month', 'day']
      .map((type) => parts.find((part) => part.type === type)?.value ?? '')
      .join('-');
  } catch {
    return null;
  }
}
