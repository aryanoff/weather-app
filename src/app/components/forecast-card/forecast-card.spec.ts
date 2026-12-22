import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ForecastCard } from './forecast-card';

describe('ForecastCard', () => {
  let component: ForecastCard;
  let fixture: ComponentFixture<ForecastCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ForecastCard],
    }).compileComponents();

    fixture = TestBed.createComponent(ForecastCard);
    fixture.componentRef.setInput('day', {
      time: '2026-01-02',
      weather_code: 1,
      temperature_2m_max: 10,
      temperature_2m_min: 3,
      precipitation_probability_max: 20,
    });
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
