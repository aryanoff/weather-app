import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Weather } from '../../services/weather';
import { FavoriteStar } from './favorite-star';

describe('FavoriteStar', () => {
  let fixture: ComponentFixture<FavoriteStar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FavoriteStar],
      providers: [
        {
          provide: Weather,
          useValue: { animations: signal(false), reducedMotion: signal(false) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FavoriteStar);
  });

  it('renders compact star button and emits toggled on click', () => {
    fixture.componentRef.setInput('compact', true);
    fixture.componentRef.setInput('starred', false);
    fixture.componentRef.setInput('label', 'Favorite Kanpur');
    fixture.detectChanges();

    let calls = 0;
    fixture.componentInstance.toggled.subscribe(() => calls++);

    const btn = fixture.nativeElement.querySelector('.star-compact') as HTMLButtonElement;
    expect(btn).toBeTruthy();
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    btn.click();
    expect(calls).toBe(1);
  });

  it('renders rolling count pill mode with live favorite count', () => {
    fixture.componentRef.setInput('compact', false);
    fixture.componentRef.setInput('starred', true);
    fixture.componentRef.setInput('count', 2);
    fixture.detectChanges();

    const pill = fixture.nativeElement.querySelector('.star-pill') as HTMLElement;
    expect(pill).toBeTruthy();
    expect(pill.textContent?.trim()).toBe('2');

    fixture.componentRef.setInput('count', 3);
    fixture.detectChanges();
    expect(pill.textContent?.trim()).toBe('3');
  });
});
