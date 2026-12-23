import {
  Component,
  DestroyRef,
  DOCUMENT,
  afterNextRender,
  effect,
  inject,
  signal,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { LucideDownload } from '@lucide/angular';
import { AppLoader } from './components/app-loader/app-loader';
import { Navbar } from './components/navbar/navbar';
import { Sidebar } from './components/sidebar/sidebar';
import { Location } from './services/location';
import { NativeNotifications } from './services/native-notifications';
import { Weather } from './services/weather';

@Component({
  selector: 'app-root',
  imports: [AppLoader, LucideDownload, Navbar, Sidebar, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly document = inject(DOCUMENT);
  private readonly locations = inject(Location);
  private readonly weather = inject(Weather);
  // Initializes Android notification channels & tap listeners without prompting on launch.
  private readonly _nativeNotifs = inject(NativeNotifications);
  readonly isNative = Capacitor.isNativePlatform();
  readonly online = signal(this.document.defaultView?.navigator.onLine ?? true);
  constructor() {
    const window = this.document.defaultView;
    const isNative = Capacitor.isNativePlatform();
    this.document.body.classList.toggle('native-platform', isNative);
    // Clean up any legacy ngsw-worker.js left over from earlier APK installs without clearing localStorage.
    if (isNative && window?.navigator && 'serviceWorker' in window.navigator) {
      window.navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          regs.forEach((reg) => void reg.unregister());
        })
        .catch(() => {});
      if ('caches' in window) {
        window.caches
          .keys()
          .then((keys) => {
            keys
              .filter((k) => k.startsWith('ngsw:'))
              .forEach((k) => void window.caches.delete(k));
          })
          .catch(() => {});
      }
    }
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
    afterNextRender(() => void this.locations.autoDetectOnLaunch());
  }
}
