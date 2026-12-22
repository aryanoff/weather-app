import { Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  LucideChevronDown,
  LucideChevronUp,
  LucideGripVertical,
  LucideX,
} from '@lucide/angular';
import { Location } from '../../services/location';
import { Weather } from '../../services/weather';
import { SavedCities } from '../../services/saved-cities';
import { SoundService } from '../../services/sound';
import { WeatherLocation } from '../../models/weather.models';
import { formatLocalTime, formatTemperature, getWeatherCondition } from '../../utils/weather.utils';
import { FavoriteStar } from '../favorite-star/favorite-star';
import { SaveCityFolder } from '../save-city-folder/save-city-folder';
import { WeatherIcon } from '../weather-icon/weather-icon';

@Component({
  selector: 'app-other-cities',
  imports: [
    RouterLink,
    FavoriteStar,
    SaveCityFolder,
    LucideChevronDown,
    LucideChevronUp,
    LucideGripVertical,
    LucideX,
    WeatherIcon,
  ],
  templateUrl: './other-cities.html',
  styleUrl: './other-cities.scss',
})
export class OtherCities {
  readonly cities = inject(SavedCities);
  readonly location = inject(Location);
  readonly weather = inject(Weather);
  private readonly sound = inject(SoundService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly now = signal(new Date());
  readonly condition = getWeatherCondition;
  readonly format = formatTemperature;
  readonly time = formatLocalTime;

  readonly draggingIndex = signal<number | null>(null);
  readonly dropTargetIndex = signal<number | null>(null);
  readonly justPinnedKey = signal<string | null>(null);

  // Exact thumbtack geometry from Inbox.mount("pin")
  readonly pinPath = 'M-6 -10H6M-4 -10V-2L-8 3H8L4 -2V-10M0 3V11';
  readonly pinFillPath = 'M-4 -10H4V-2L8 3H-8L-4 -2Z';

  private pinTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const id = setInterval(() => {
      if (!document.hidden) this.now.set(new Date());
    }, 30000);
    this.destroyRef.onDestroy(() => {
      clearInterval(id);
      if (this.pinTimer) clearTimeout(this.pinTimer);
    });
  }

  isSelected(cityLocation: WeatherLocation): boolean {
    const selected = this.location.selectedLocation();
    return (
      selected.latitude === cityLocation.latitude &&
      selected.longitude === cityLocation.longitude &&
      selected.name === cityLocation.name
    );
  }

  async selectCity(cityLocation: WeatherLocation): Promise<void> {
    this.location.selectLocation(cityLocation);
    const reduce =
      !this.weather.animations() ||
      this.weather.reducedMotion() ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth';

    const url = (this.router.url.split('?')[0].split('#')[0] || '/').replace(/\/+$/, '') || '/';
    if (url !== '/') {
      await this.router.navigate(['/']);
    }

    if (typeof window !== 'undefined') {
      const scrollToCard = () => {
        const hero = document.querySelector('#forecast');
        if (hero && typeof hero.scrollIntoView === 'function') {
          hero.scrollIntoView({ behavior, block: 'start' });
        } else if (typeof window.scrollTo === 'function') {
          window.scrollTo({ top: 0, behavior });
        }
      };
      if (url !== '/' && typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(scrollToCard);
      } else {
        scrollToCard();
      }
    }
  }

  togglePin(location: WeatherLocation): void {
    this.sound.click('pin');
    const key = this.cities.key(location);
    const shouldAnimate =
      this.weather.animations() &&
      !this.weather.reducedMotion() &&
      (typeof window === 'undefined' ||
        typeof window.matchMedia !== 'function' ||
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    // Measure current vertical positions for FLIP glide animation
    const before = new Map<string, number>();
    if (shouldAnimate) {
      this.host.nativeElement
        .querySelectorAll('.city-card[data-city-key]')
        .forEach((node: Element) => {
          const el = node as HTMLElement;
          if (el.dataset['cityKey']) {
            before.set(el.dataset['cityKey'], el.getBoundingClientRect().top);
          }
        });
    }

    this.cities.togglePin(location);

    const isNowPinned = !!this.cities.cities().find((c) => this.cities.key(c.location) === key)?.pinned;
    if (isNowPinned && shouldAnimate) {
      this.justPinnedKey.set(key);
      if (this.pinTimer) clearTimeout(this.pinTimer);
      this.pinTimer = setTimeout(() => {
        this.justPinnedKey.set(null);
        this.pinTimer = null;
      }, 420);
    }

    if (shouldAnimate && before.size > 0 && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        this.host.nativeElement
          .querySelectorAll('.city-card[data-city-key]')
          .forEach((node: Element) => {
            const el = node as HTMLElement;
            const k = el.dataset['cityKey'];
            const prevTop = k ? before.get(k) : undefined;
            if (prevTop === undefined) return;
            const deltaY = prevTop - el.getBoundingClientRect().top;
            if (Math.abs(deltaY) < 1) return;
            const lift = k === key && isNowPinned;
            el.style.transition = 'none';
            el.style.transform = lift
              ? `translateY(${deltaY}px) scale(1.042) rotate(-2.1deg)`
              : `translateY(${deltaY}px)`;
            el.style.zIndex = lift ? '5' : '';
            void el.offsetHeight;
            el.style.transition = 'transform 0.42s cubic-bezier(0.22, 1.32, 0.36, 1)';
            el.style.transform = '';
            setTimeout(() => {
              el.style.transition = '';
              el.style.zIndex = '';
            }, 460);
          });
      });
    }
  }

  onCardDragStart(event: DragEvent, index: number): void {
    this.draggingIndex.set(index);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('application/x-saved-index', String(index));
    }
  }

  onCardDragOver(event: DragEvent, index: number): void {
    if (this.draggingIndex() === null) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    if (this.dropTargetIndex() !== index) this.dropTargetIndex.set(index);
  }

  onCardDrop(event: DragEvent, targetIndex: number): void {
    event.preventDefault();
    let from = this.draggingIndex();
    if (from === null && event.dataTransfer) {
      const parsed = Number(event.dataTransfer.getData('application/x-saved-index'));
      if (Number.isInteger(parsed)) from = parsed;
    }
    this.clearDragState();
    if (from !== null && from !== targetIndex) {
      this.cities.reorder(from, targetIndex);
    }
  }

  clearDragState(): void {
    this.draggingIndex.set(null);
    this.dropTargetIndex.set(null);
  }
}
