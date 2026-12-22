import { Component, DestroyRef, DOCUMENT, effect, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppLoader } from './components/app-loader/app-loader';
import { Navbar } from './components/navbar/navbar';
import { Sidebar } from './components/sidebar/sidebar';
import { Weather } from './services/weather';

@Component({
  selector: 'app-root',
  imports: [AppLoader, Navbar, Sidebar, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly document = inject(DOCUMENT);
  private readonly weather = inject(Weather);
  readonly online = signal(this.document.defaultView?.navigator.onLine ?? true);
  constructor() {
    const window = this.document.defaultView;
    const update = () => this.online.set(window?.navigator.onLine ?? true);
    window?.addEventListener('online', update);
    window?.addEventListener('offline', update);
    inject(DestroyRef).onDestroy(() => {
      window?.removeEventListener('online', update);
      window?.removeEventListener('offline', update);
    });
    effect(() =>
      this.document.body.classList.toggle(
        'reduce-motion',
        !this.weather.animations() || this.weather.reducedMotion(),
      ),
    );
  }
}
