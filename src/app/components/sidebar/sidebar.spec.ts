import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Sidebar } from './sidebar';

describe('Sidebar', () => {
  let fixture: ComponentFixture<Sidebar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Sidebar],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Sidebar);
    fixture.detectChanges();
  });

  it('renders all 6 nav routes with sliding active indicator and tooltips', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.navigation a').length).toBe(6);
    expect(el.querySelector('.active-pill')).toBeTruthy();
    expect(el.querySelectorAll('.nav-tooltip').length).toBe(6);
    expect(fixture.componentInstance.activeIndex()).toBe(0);
  });

  it('renders 5 labeled mobile tabs (4 primary + More sheet with no hamburger menu)', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.mobile-tabbar a').length).toBe(4);
    const moreBtn = el.querySelector('.more-tab') as HTMLButtonElement;
    expect(moreBtn).toBeTruthy();
    expect(el.querySelectorAll('.mobile-tabbar .m-label').length).toBe(5);

    moreBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('.more-sheet')).toBeTruthy();
    expect(el.querySelectorAll('.sheet-item').length).toBe(4);
    expect(el.querySelector('a[href="/downloads/weather-now-v1.0.apk"]')).toBeTruthy();

    (el.querySelector('.sheet-backdrop') as HTMLElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.more-sheet')).toBeNull();
  });
});
