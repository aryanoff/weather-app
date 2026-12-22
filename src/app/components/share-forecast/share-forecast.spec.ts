import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '../../services/location';
import { Weather } from '../../services/weather';
import { ShareForecast } from './share-forecast';

describe('ShareForecast', () => {
  let fixture: ComponentFixture<ShareForecast>;
  let component: ShareForecast;

  beforeEach(async () => {
    const mockWeather = {
      temperatureUnit: signal('celsius' as const),
      windUnit: signal('km/h' as const),
      animations: signal(false),
      reducedMotion: signal(false),
      currentWeather: signal({
        temperature_2m: 26,
        weather_code: 1,
        is_day: 1,
        relative_humidity_2m: 58,
        wind_speed_10m: 11,
      }),
      dailyForecast: signal([{ time: '2026-12-21', temperature_2m_max: 29, temperature_2m_min: 17 }]),
    };
    const mockLocation = {
      locationLabel: signal('Kanpur, India'),
    };

    await TestBed.configureTestingModule({
      imports: [ShareForecast],
      providers: [
        { provide: Weather, useValue: mockWeather },
        { provide: Location, useValue: mockLocation },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ShareForecast);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('switches between Forecast and Weather App share messages', () => {
    expect(component.shareMessage()).toContain('Kanpur, India');
    expect(component.shareMessage()).toContain('26°C');

    component.setMode('app');
    fixture.detectChanges();
    expect(component.shareMessage()).toContain('Weather Now');
  });

  it('renders interactive paper-plane send button and quick share channels', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.send-stage')).toBeTruthy();
    expect(el.querySelector('.send-svg')).toBeTruthy();
    expect(el.querySelectorAll('.channel-btn').length).toBe(3);
  });

  it('transitions to sent state and resets on second click', async () => {
    await component.send();
    fixture.detectChanges();
    expect(component.sent()).toBe(true);

    await component.send();
    fixture.detectChanges();
    expect(component.sent()).toBe(false);
  });
});
