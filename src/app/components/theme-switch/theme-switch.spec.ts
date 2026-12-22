import { TestBed } from '@angular/core/testing';
import { Theme } from '../../services/theme';
import { ThemeSwitch } from './theme-switch';
describe('ThemeSwitch', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ imports: [ThemeSwitch] });
  });
  afterEach(() => {
    localStorage.clear();
    document.body.classList.remove('dark-theme');
  });
  it('toggles the accessible optical switch and persists the theme', () => {
    const fixture = TestBed.createComponent(ThemeSwitch);
    fixture.detectChanges();
    const element = fixture.nativeElement.querySelector('[role="switch"]') as HTMLButtonElement;
    element.click();
    fixture.detectChanges();
    expect(TestBed.inject(Theme).isDark()).toBe(true);
    expect(element.getAttribute('aria-checked')).toBe('true');
    expect(localStorage.getItem('weather-theme')).toBe('dark');
    element.click();
    fixture.detectChanges();
    expect(element.getAttribute('aria-checked')).toBe('false');
  });
});
