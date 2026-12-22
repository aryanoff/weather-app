import { Injectable, Injector, inject } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Weather } from './weather';

interface SystemSoundPluginInterface {
  playClick(): Promise<void>;
  playNav(options: { direction: 'left' | 'right' }): Promise<void>;
}

const SystemSound = registerPlugin<SystemSoundPluginInterface>('SystemSound');
const CLICK_COOLDOWN_MS = 130;

@Injectable({ providedIn: 'root' })
export class SoundService {
  // Resolve Weather lazily only on native Android so web/isolated tests never trigger extra API fetches.
  private readonly injector = inject(Injector);
  private readonly lastPlayed = new Map<string, number>();

  click(key = 'default'): void {
    if (!this.canPlay(key, CLICK_COOLDOWN_MS)) return;
    SystemSound.playClick().catch(() => {
      // Ignore quietly if native plugin or system audio is unavailable.
    });
  }

  navStep(direction: 'left' | 'right'): void {
    if (!this.canPlay('nav', CLICK_COOLDOWN_MS)) return;
    SystemSound.playNav({ direction }).catch(() => {
      // Ignore quietly if native plugin or system audio is unavailable.
    });
  }

  private canPlay(key: string, cooldownMs: number): boolean {
    if (!Capacitor.isNativePlatform()) return false;
    if (!this.injector.get(Weather).uiSounds()) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    const now = Date.now();
    const prev = this.lastPlayed.get(key) ?? 0;
    if (now - prev < cooldownMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }
}
