import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FORECAST_API_URL } from '../../constants/weather-api';
import { SavedCities } from '../../services/saved-cities';
import { OtherCities } from './other-cities';
describe('OtherCities', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [OtherCities],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });
  afterEach(() => localStorage.clear());
  it('loads saved locations in one compact preview request', () => {
    const fixture = TestBed.createComponent(OtherCities);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const request = http.expectOne(
      (req) => req.url === FORECAST_API_URL && req.params.get('forecast_days') === '1',
    );
    expect(request.request.params.get('latitude')?.split(',').length).toBe(4);
    request.flush(
      Array.from({ length: 4 }, () => ({
        timezone: 'Asia/Kolkata',
        current: { temperature_2m: 16, weather_code: 1, is_day: 0 },
        daily: { temperature_2m_max: [22], temperature_2m_min: [11] },
      })),
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.city-card').length).toBe(4);
    const saved = TestBed.inject(SavedCities);
    expect(saved.preview(saved.cities()[0].location)?.current?.temperature_2m).toBe(16);
  });

  it('pins a city to the top of saved cities and unpins it cleanly', () => {
    const fixture = TestBed.createComponent(OtherCities);
    fixture.detectChanges();
    const saved = TestBed.inject(SavedCities);
    const targetName = saved.cities()[2].location.name;

    const pinBtns = fixture.nativeElement.querySelectorAll('.pin-btn') as NodeListOf<HTMLButtonElement>;
    expect(pinBtns.length).toBe(4);
    pinBtns[2].click();
    fixture.detectChanges();

    expect(saved.cities()[0].location.name).toBe(targetName);
    expect(saved.cities()[0].pinned).toBe(true);
    expect(fixture.nativeElement.querySelector('.pinned-badge')).toBeTruthy();

    // Unpin removes pinned state cleanly
    (fixture.nativeElement.querySelector('.pin-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(saved.cities()[0].pinned).toBe(false);
  });
});
