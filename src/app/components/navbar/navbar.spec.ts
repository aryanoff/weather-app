import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Navbar } from './navbar';

describe('Navbar', () => {
  let fixture: ComponentFixture<Navbar>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Navbar);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('renders location, live search, notifications, theme switch, and developer portfolio link', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.location')?.textContent).toContain('Kanpur, India');
    expect(el.querySelector('app-live-search')).toBeTruthy();
    expect(el.querySelector('app-theme-switch')).toBeTruthy();
    expect(el.querySelector('.profile')).toBeNull();

    const devLink = el.querySelector('.dev-link') as HTMLAnchorElement;
    expect(devLink).toBeTruthy();
    expect(devLink.textContent).toContain('Visit Developer');
    expect(devLink.href).toBe('https://aryannoff.vercel.app/');
    expect(devLink.target).toBe('_blank');
    expect(devLink.rel).toContain('noopener');
  });
});
