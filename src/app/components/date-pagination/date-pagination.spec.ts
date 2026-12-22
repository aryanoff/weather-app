import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ForecastDay } from '../../models/weather.models';
import { DatePagination } from './date-pagination';

const mockDays: ForecastDay[] = Array.from({ length: 7 }, (_, i) => ({
  time: `2026-12-${String(19 + i).padStart(2, '0')}`,
  weather_code: 1,
  temperature_2m_max: 22 + i,
  temperature_2m_min: 10,
  apparent_temperature_max: 21,
  apparent_temperature_min: 9,
  sunrise: null,
  sunset: null,
  daylight_duration: null,
  sunshine_duration: null,
  uv_index_max: 4,
  precipitation_sum: 0,
  rain_sum: 0,
  showers_sum: 0,
  snowfall_sum: 0,
  precipitation_hours: 0,
  precipitation_probability_max: 0,
  wind_speed_10m_max: 12,
  wind_gusts_10m_max: 20,
  wind_direction_10m_dominant: 300,
}));

describe('DatePagination', () => {
  let fixture: ComponentFixture<DatePagination>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DatePagination],
    }).compileComponents();
    fixture = TestBed.createComponent(DatePagination);
    fixture.componentRef.setInput('days', mockDays);
    fixture.componentRef.setInput('selectedTime', mockDays[0].time);
    fixture.detectChanges();
  });

  it('renders day pills and emits selected date on click or arrow step', () => {
    const emitted: string[] = [];
    fixture.componentInstance.selectDay.subscribe((v) => emitted.push(v));

    const buttons = fixture.nativeElement.querySelectorAll('.day-btn') as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(7);

    buttons[3].click();
    expect(emitted[0]).toBe(mockDays[3].time);

    fixture.componentInstance.step(1);
    expect(emitted[1]).toBe(mockDays[1].time);
  });
});
