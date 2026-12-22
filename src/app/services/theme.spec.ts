import { TestBed } from '@angular/core/testing';
import { Theme } from './theme';

describe('Theme', () => {
  let service: Theme;

  beforeEach(() => {
    localStorage.removeItem('weather-theme');
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.removeItem('weather-theme');
    document.body.classList.remove('dark-theme');
  });

  it('should be created', () => {
    service = TestBed.inject(Theme);
    expect(service).toBeTruthy();
  });

  it('should toggle and persist the active theme', () => {
    service = TestBed.inject(Theme);
    expect(service.isDark()).toBe(false);

    service.toggleTheme();
    expect(service.isDark()).toBe(true);
    expect(document.body.classList.contains('dark-theme')).toBe(true);
    expect(localStorage.getItem('weather-theme')).toBe('dark');

    service.toggleTheme();
    expect(service.isDark()).toBe(false);
    expect(document.body.classList.contains('dark-theme')).toBe(false);
    expect(localStorage.getItem('weather-theme')).toBe('light');
  });

  it('should apply a saved dark theme when created', () => {
    localStorage.setItem('weather-theme', 'dark');
    service = TestBed.inject(Theme);

    expect(service.isDark()).toBe(true);
    expect(document.body.classList.contains('dark-theme')).toBe(true);
  });
});
