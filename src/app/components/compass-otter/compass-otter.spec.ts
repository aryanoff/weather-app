import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CompassOtter } from './compass-otter';

describe('CompassOtter', () => {
  let fixture: ComponentFixture<CompassOtter>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CompassOtter],
    }).compileComponents();
    fixture = TestBed.createComponent(CompassOtter);
    fixture.componentRef.setInput('code', '404');
    fixture.componentRef.setInput('headline', 'Location not found');
    fixture.componentRef.setInput('actionLabel', 'Take me home');
    fixture.detectChanges();
  });

  it('renders fallback image gracefully when WebGL2 is unavailable and emits action', () => {
    let clicked = 0;
    fixture.componentInstance.action.subscribe(() => clicked++);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.backdrop-code')?.textContent?.trim()).toBe('404');
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Location not found');
    expect(el.querySelector('.otter-fallback')).toBeTruthy();

    (el.querySelector('.otter-cta') as HTMLButtonElement).click();
    expect(clicked).toBe(1);
  });
});
