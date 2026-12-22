import { Component, DestroyRef, inject, signal } from '@angular/core';
import { LucideArrowUpRight, LucideLocateFixed, LucideMapPin } from '@lucide/angular';
import { Location } from '../../services/location';
import { LiveSearch } from '../live-search/live-search';
import { NotificationCenter } from '../notification-center/notification-center';
import { ThemeSwitch } from '../theme-switch/theme-switch';

@Component({
  selector: 'app-navbar',
  imports: [
    LucideArrowUpRight,
    LucideLocateFixed,
    LucideMapPin,
    LiveSearch,
    NotificationCenter,
    ThemeSwitch,
  ],
  styleUrl: './navbar.scss',
  templateUrl: './navbar.html',
})
export class Navbar {
  private readonly locations = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private gpsRequest = 0;

  readonly location = this.locations.locationLabel;
  readonly isLocating = signal(false);
  readonly locationError = signal<string | null>(null);

  constructor() {
    this.destroyRef.onDestroy(() => this.gpsRequest++);
  }

  async useMyLocation(): Promise<void> {
    if (this.isLocating()) return;

    const request = ++this.gpsRequest;
    const previousLocation = this.locations.selectedLocation();
    this.locationError.set(null);
    this.isLocating.set(true);

    try {
      const location = await this.locations.useCurrentLocation();
      if (request === this.gpsRequest && this.locations.selectedLocation() === previousLocation) {
        this.locations.selectLocation(location, false);
      }
    } catch (error) {
      if (request === this.gpsRequest && this.locations.selectedLocation() === previousLocation) {
        this.locationError.set(
          error instanceof Error ? error.message : 'Your location is unavailable.',
        );
      }
    } finally {
      if (request === this.gpsRequest) {
        this.isLocating.set(false);
      }
    }
  }
}
