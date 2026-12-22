import { Injectable, signal } from '@angular/core';
import { WeatherLocation } from '../models/weather.models';

@Injectable({ providedIn: 'root' })
export class CityDrag {
  readonly draggingCity = signal<WeatherLocation | null>(null);
  readonly isOverFolder = signal(false);
  readonly savedTick = signal(0);

  start(city: WeatherLocation): void {
    this.draggingCity.set(city);
  }

  setOverFolder(over: boolean): void {
    this.isOverFolder.set(over);
  }

  notifySaved(): void {
    this.savedTick.update((n) => n + 1);
  }

  end(): void {
    this.draggingCity.set(null);
    this.isOverFolder.set(false);
  }
}
