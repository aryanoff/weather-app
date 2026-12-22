import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Weather } from '../../services/weather';
import { BrandLogo } from '../brand-logo/brand-logo';

@Component({
  selector: 'app-loader',
  imports: [BrandLogo],
  template: `
    @if (visible()) {
      <div class="splash" [class.hiding]="hiding()" role="status" aria-live="polite" aria-label="Loading Weather Now">
        <div class="splash-inner">
          <div class="logo-stage">
            <span class="stage-aura" aria-hidden="true"></span>
            <span class="stage-ring" aria-hidden="true"></span>
            <app-brand-logo [size]="136" mode="loading" [interactive]="false" />
          </div>
          <h1>Weather Now</h1>
          <p>Syncing live forecast...</p>
          <span class="loader-bar" aria-hidden="true"><span></span></span>
        </div>
      </div>
    }
  `,
  styles: `
    .splash {
      position: fixed; inset: 0; z-index: 999; display: grid; place-items: center;
      padding:
        calc(20px + env(safe-area-inset-top, 0px))
        calc(20px + env(safe-area-inset-right, 0px))
        calc(20px + env(safe-area-inset-bottom, 0px))
        calc(20px + env(safe-area-inset-left, 0px));
      background:
        radial-gradient(ellipse 58% 46% at 50% 38%, rgba(93, 99, 255, 0.18), transparent 72%),
        radial-gradient(ellipse 40% 32% at 54% 44%, rgba(83, 201, 238, 0.14), transparent 70%),
        var(--background);
      backdrop-filter: blur(20px);
      transition: opacity 0.44s cubic-bezier(0.22, 1, 0.36, 1), transform 0.44s cubic-bezier(0.22, 1, 0.36, 1);
    }
    :host-context(body.native-platform) .splash {
      backdrop-filter: none;
      transition: opacity 0.18s ease-out;
    }
    .splash.hiding { opacity: 0; transform: scale(1.04); pointer-events: none; }
    .splash-inner { display: grid; justify-items: center; gap: 10px; text-align: center; }
    .logo-stage {
      position: relative;
      display: grid;
      place-items: center;
      width: 176px;
      height: 176px;
      margin-bottom: 4px;
    }
    .stage-aura {
      position: absolute;
      inset: 10px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(93, 99, 255, 0.24), rgba(83, 201, 238, 0.12) 48%, transparent 74%);
      animation: aura-pulse 2.1s ease-in-out infinite;
    }
    .stage-ring {
      position: absolute;
      inset: 4px;
      border-radius: 50%;
      border: 1.5px solid transparent;
      border-top-color: rgba(93, 99, 255, 0.52);
      border-right-color: rgba(83, 201, 238, 0.42);
      animation: ring-orbit 2.6s linear infinite;
    }
    h1 {
      font-size: 27px;
      font-weight: 800;
      letter-spacing: -0.035em;
      background: linear-gradient(120deg, var(--text-primary), var(--primary));
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    p { font-size: 13px; color: var(--text-secondary); animation: text-breathe 1.8s ease-in-out infinite; }
    .loader-bar {
      width: 162px; height: 4px; margin-top: 8px; border-radius: 99px;
      background: var(--border); overflow: hidden;
      span {
        display: block; width: 42%; height: 100%; border-radius: 99px;
        background: linear-gradient(90deg, #53c9ee, #5d63ff, #a855f7);
        animation: bar-slide 1.15s ease-in-out infinite;
      }
    }
    @keyframes aura-pulse { 0%, 100% { transform: scale(0.9); opacity: 0.72; } 50% { transform: scale(1.08); opacity: 1; } }
    @keyframes ring-orbit { to { transform: rotate(360deg); } }
    @keyframes text-breathe { 0%, 100% { opacity: 0.68; } 50% { opacity: 1; } }
    @keyframes bar-slide { 0% { transform: translateX(-110%); } 100% { transform: translateX(260%); } }
    @media (prefers-reduced-motion: reduce) {
      .stage-aura, .stage-ring, p, .loader-bar span { animation: none; }
      .loader-bar span { width: 100%; }
    }
  `,
})
export class AppLoader {
  private readonly weather = inject(Weather);
  private readonly destroyRef = inject(DestroyRef);

  readonly visible = signal(true);
  readonly hiding = signal(false);

  private readonly isNative = Capacitor.isNativePlatform();
  private readonly minTimer: ReturnType<typeof setTimeout>;
  private readonly maxTimer: ReturnType<typeof setTimeout>;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private minElapsed = false;
  private dismissed = false;

  constructor() {
    // Native Android already displays Theme.SplashScreen, so hand off directly to dashboard.
    const minDelay = this.isNative ? 0 : 750;
    const maxDelay = this.isNative ? 520 : 1750;
    const fadeMs = this.isNative ? 180 : 450;

    this.minTimer = setTimeout(() => {
      this.minElapsed = true;
      if (!this.weather.isLoading() || this.weather.response()) this.dismiss(fadeMs);
    }, minDelay);

    // Never trap users on slow or offline networks.
    this.maxTimer = setTimeout(() => this.dismiss(fadeMs), maxDelay);

    effect(() => {
      if ((!this.weather.isLoading() || this.weather.response()) && this.minElapsed) {
        this.dismiss(fadeMs);
      }
    });

    this.destroyRef.onDestroy(() => {
      clearTimeout(this.minTimer);
      clearTimeout(this.maxTimer);
      if (this.hideTimer) clearTimeout(this.hideTimer);
    });
  }

  private dismiss(fadeMs = 450): void {
    if (this.dismissed) return;
    this.dismissed = true;
    this.hiding.set(true);
    this.hideTimer = setTimeout(() => {
      this.visible.set(false);
      this.hideTimer = null;
    }, fadeMs);
  }
}
