import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AirQuality } from './air-quality';

describe('AirQuality', () => {
  let service: AirQuality;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AirQuality);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
