import {
  convertTemperature,
  convertWindSpeed,
  formatForecastDate,
  formatForecastTime,
  formatApiTime,
  localDateKey,
  formatLocalDate,
  formatLocalTime,
  formatTemperature,
  getWeatherCondition,
  uvCategory,
} from './weather.utils';

describe('Weather utilities', () => {
  it('maps WMO codes and switches the clear and partly cloudy icons at night', () => {
    expect(getWeatherCondition(0, 0)).toEqual({ code: 0, label: 'Clear sky', icon: 'clear-night' });
    expect(getWeatherCondition(2, 1).icon).toBe('partly-cloudy-day');
    expect(getWeatherCondition(2, false).icon).toBe('partly-cloudy-night');
    expect(getWeatherCondition(95).icon).toBe('thunderstorm');
    expect(getWeatherCondition(77).icon).toBe('snow');
    expect(getWeatherCondition(999).icon).toBe('unknown');
    expect(getWeatherCondition(null).label).toBe('Conditions unavailable');
  });

  it('converts temperatures and wind speeds once while preserving unavailable values and zero', () => {
    expect(convertTemperature(0, 'fahrenheit')).toBe(32);
    expect(convertTemperature(-40, 'fahrenheit')).toBe(-40);
    expect(convertTemperature(null, 'fahrenheit')).toBeNull();
    expect(formatTemperature(null)).toBe('—');
    expect(formatTemperature(0)).toBe('0°C');
    expect(convertWindSpeed(36, 'm/s')).toBe(10);
    expect(convertWindSpeed(16.09344, 'mph')).toBeCloseTo(10);
  });

  it('formats the current time using the requested timezone and keeps forecast wall times local', () => {
    const date = new Date('2026-12-19T22:00:00Z');
    expect(formatLocalTime(date, 'Asia/Kolkata')).toBe('03:30 AM');
    expect(formatLocalDate(date, 'Asia/Kolkata')).toContain('December 20');
    expect(formatLocalDate(date, 'America/New_York')).toContain('December 19');
    expect(formatLocalTime(date, 'Invalid/Zone')).toBe('—');
    expect(formatForecastDate('2026-12-20T00:00')).toContain('Dec 20');
    expect(formatForecastTime('2026-12-20T03:30')).toBe('03:30 AM');
  });

  it('handles missing UV values without interpreting them as zero', () => {
    expect(uvCategory(null)).toBe('Unavailable');
    expect(uvCategory(0)).toBe('Low');
    expect(uvCategory(7)).toBe('High');
    expect(uvCategory(11)).toBe('Extreme');
  });

  it('converts fixed API offsets across daylight-saving changes', () => {
    expect(formatApiTime('2026-03-08T02:30', -18000, 'America/New_York')).toBe('03:30 AM');
    expect(localDateKey(new Date('2026-12-19T22:00:00Z'), 'Asia/Kolkata')).toBe('2026-12-20');
  });
});
