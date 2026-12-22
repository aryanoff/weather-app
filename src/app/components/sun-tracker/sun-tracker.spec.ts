import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SunTracker } from './sun-tracker';

describe('SunTracker', () => {
  let fixture: ComponentFixture<SunTracker>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SunTracker],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(SunTracker);
    fixture.detectChanges();
  });
  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });
});
