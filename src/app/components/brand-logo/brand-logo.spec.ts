import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrandLogo } from './brand-logo';

describe('BrandLogo', () => {
  let fixture: ComponentFixture<BrandLogo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BrandLogo],
    }).compileComponents();
    fixture = TestBed.createComponent(BrandLogo);
    fixture.detectChanges();
  });

  it('renders sun centered at local origin, cloud, orbital ring glints, and 3 drops', () => {
    const el = fixture.nativeElement as HTMLElement;
    const sunGroup = el.querySelector('.sun-group');
    const sunRays = el.querySelector('.sun-rays');
    expect(sunGroup?.getAttribute('transform')).toBe('translate(122 72)');
    // Animated .sun-rays MUST NOT carry an SVG transform attribute that CSS rotate would override
    expect(sunRays?.hasAttribute('transform')).toBe(false);
    expect(el.querySelector('.cloud-group')).toBeTruthy();
    expect(el.querySelector('.ring-glint.front')?.getAttribute('pathLength')).toBe('100');
    expect(el.querySelector('.ring-glint.back')?.getAttribute('pathLength')).toBe('100');
    expect(el.querySelectorAll('.drop').length).toBe(3);
  });

  it('separates pointer tilt layer from click pop layer', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.logo-tilt')).toBeTruthy();
    expect(el.querySelector('.logo-pop')).toBeTruthy();
  });
});
