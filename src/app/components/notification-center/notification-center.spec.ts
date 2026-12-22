import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AirQuality } from '../../services/air-quality';
import { Location } from '../../services/location';
import { Weather } from '../../services/weather';
import { NotificationCenter } from './notification-center';

describe('NotificationCenter', () => {
  let fixture: ComponentFixture<NotificationCenter>;
  let component: NotificationCenter;

  beforeEach(async () => {
    localStorage.clear();
    const mockWeather = {
      notifications: signal(true),
      animations: signal(false),
      reducedMotion: signal(false),
      windUnit: signal('km/h' as const),
      temperatureUnit: signal('celsius' as const),
      dailyForecast: signal([
        {
          time: '2026-12-21',
          precipitation_probability_max: 80,
          uv_index_max: 7,
          wind_gusts_10m_max: 45,
          temperature_2m_max: 24,
        },
        {
          time: '2026-12-22',
          temperature_2m_max: 14,
        },
      ]),
    };
    const mockAir = {
      current: signal({ us_aqi: 120 }),
    };
    const mockLocation = {
      locationLabel: signal('Kanpur, India'),
    };

    await TestBed.configureTestingModule({
      imports: [NotificationCenter],
      providers: [
        { provide: Weather, useValue: mockWeather },
        { provide: AirQuality, useValue: mockAir },
        { provide: Location, useValue: mockLocation },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationCenter);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('shows unread alert count and toggles mark-all-read envelope state', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(component.unreadCount()).toBe(5);
    expect(el.querySelector('.unread-badge')?.textContent?.trim()).toBe('5');

    const bell = el.querySelector('.notification-btn') as HTMLButtonElement;
    bell.click();
    fixture.detectChanges();

    expect(el.querySelector('.notification-panel')).toBeTruthy();
    expect(el.querySelector('.envelope-svg')).toBeTruthy();
    expect(el.querySelectorAll('.alert-row').length).toBe(5);

    const envelopeBtn = el.querySelector('.envelope-card') as HTMLButtonElement;
    envelopeBtn.click();
    fixture.detectChanges();

    expect(component.allRead()).toBe(true);
    expect(component.unreadCount()).toBe(0);
    expect(envelopeBtn.getAttribute('aria-pressed')).toBe('true');

    envelopeBtn.click();
    fixture.detectChanges();

    expect(component.allRead()).toBe(false);
    expect(component.unreadCount()).toBe(5);
  });

  it('allows marking individual weather alerts read until all are read', () => {
    component.togglePanel();
    fixture.detectChanges();

    const firstAlert = component.alertItems()[0];
    component.toggleItemRead(firstAlert);
    fixture.detectChanges();

    expect(component.unreadCount()).toBe(4);
    expect(component.allRead()).toBe(false);

    for (const item of component.alertItems()) {
      if (!item.read) component.toggleItemRead(item);
    }
    fixture.detectChanges();

    expect(component.unreadCount()).toBe(0);
    expect(component.allRead()).toBe(true);
  });
});
