import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TemperatureChart } from './temperature-chart';

describe('TemperatureChart', () => {
  let fixture: ComponentFixture<TemperatureChart>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TemperatureChart],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(TemperatureChart);
    fixture.detectChanges();
  });
  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });
});
