import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AirQuality } from './air-quality';

describe('AirQuality', () => {
  let fixture: ComponentFixture<AirQuality>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AirQuality],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(AirQuality);
    fixture.detectChanges();
  });
  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });
});
