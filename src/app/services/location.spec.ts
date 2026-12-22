import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_LOCATION, GEOCODING_API_URL } from '../constants/weather-api';
import { Location } from './location';

describe('Location', () => {
  let service: Location;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(Location);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('defaults to Kanpur when no location is saved', () => {
    expect(service.selectedLocation().name).toBe(DEFAULT_LOCATION.name);
    expect(service.locationLabel()).toBe('Kanpur, India');
  });

  it('skips geocoding calls for short queries (< 3 chars)', () => {
    let emitted: unknown[] = [];
    service.searchCities('Ka').subscribe((results) => (emitted = results));
    httpMock.expectNone(GEOCODING_API_URL);
    expect(emitted).toEqual([]);
  });

  it('rejects invalid coordinates', () => {
    expect(() => service.selectLocation({ name: 'Bad', latitude: 999, longitude: 0 })).toThrow();
  });

  it('does not persist precise coordinates for an ephemeral location', () => {
    service.selectLocation(DEFAULT_LOCATION);
    const saved = localStorage.getItem('weather-location');
    service.selectLocation(
      { name: 'Current Location', latitude: 11.12345, longitude: 22.54321 },
      false,
    );
    expect(service.selectedLocation().name).toBe('Current Location');
    expect(localStorage.getItem('weather-location')).toBe(saved);
  });
});
