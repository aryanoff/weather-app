import { DOCUMENT, DestroyRef, Injectable, inject, signal } from '@angular/core';
export type ThemeMode = 'light' | 'dark' | 'system';
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly document = inject(DOCUMENT);
  private readonly media = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
  readonly mode = signal<ThemeMode>(this.readMode());
  readonly isDark = signal(false);
  constructor() {
    this.applyTheme();
    const listener = () => {
      if (this.mode() === 'system') this.applyTheme();
    };
    this.media?.addEventListener('change', listener);
    inject(DestroyRef).onDestroy(() => this.media?.removeEventListener('change', listener));
  }
  setMode(mode: ThemeMode): void {
    this.mode.set(mode);
    this.applyTheme();
    try {
      this.document.defaultView?.localStorage.setItem('weather-theme', mode);
    } catch {
      /* working session fallback */
    }
  }
  toggleTheme(): void {
    this.setMode(this.isDark() ? 'light' : 'dark');
  }
  private readMode(): ThemeMode {
    try {
      const value = this.document.defaultView?.localStorage.getItem('weather-theme');
      return value === 'dark' || value === 'system' ? value : 'light';
    } catch {
      return 'light';
    }
  }
  private applyTheme(): void {
    this.isDark.set(
      this.mode() === 'dark' || (this.mode() === 'system' && this.media?.matches === true),
    );
    this.document.body.classList.toggle('dark-theme', this.isDark());
  }
}
