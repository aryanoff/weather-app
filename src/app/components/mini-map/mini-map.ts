import { Component, computed, effect, input, signal } from '@angular/core';

const ZOOM = 3;
const GRID_SIZE = 2 ** ZOOM;

export function satellitePreview(latitude: number, longitude: number) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 85.051129 || Math.abs(longitude) > 180) {
    return null;
  }
  const latRad = (latitude * Math.PI) / 180;
  const xFloat = ((longitude + 180) / 360) * GRID_SIZE;
  const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * GRID_SIZE;

  const x = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(xFloat)));
  const y = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(yFloat)));
  const fx = xFloat - x;
  const fy = yFloat - y;

  return {
    // Esri World Imagery uses /{z}/{y}/{x} (row before col) — free, no API key required.
    url: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${ZOOM}/${y}/${x}`,
    x: Math.max(10, Math.min(90, fx * 100)),
    y: Math.max(10, Math.min(90, fy * 100)),
  };
}

@Component({
  selector: 'app-mini-map',
  template: `
    <span
      class="mini-map"
      role="img"
      [attr.aria-label]="label() + ' satellite map location'"
      [title]="label() + ' · ' + latitude().toFixed(2) + '°, ' + longitude().toFixed(2) + '°'"
    >
      @if (preview(); as map) {
        @if (!failed()) {
          <img
            [src]="map.url"
            alt=""
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            (error)="failed.set(true)"
          />
        }
        <span class="pin" [style.left.%]="map.x" [style.top.%]="map.y" aria-hidden="true"></span>
      }
    </span>
  `,
  styles: `
    :host { display: flex; flex-shrink: 0; }
    .mini-map {
      position: relative;
      width: 44px;
      height: 44px;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid var(--border);
      background: linear-gradient(135deg, #0f2f5f, #1d5b8e);
      box-shadow: 0 2px 8px #090d2022;
    }
    img { display: block; width: 100%; height: 100%; object-fit: cover; }
    .pin {
      position: absolute;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #ef4444;
      border: 1.5px solid #fff;
      box-shadow: 0 0 0 4px #ef444455, 0 2px 6px #00000066;
      transform: translate(-50%, -50%);
      pointer-events: none;
    }
  `,
})
export class MiniMap {
  readonly latitude = input.required<number>();
  readonly longitude = input.required<number>();
  readonly label = input('Location');
  readonly failed = signal(false);
  readonly preview = computed(() => satellitePreview(this.latitude(), this.longitude()));

  constructor() {
    effect(() => {
      // Reset tile error state whenever coordinates resolve to a new tile URL.
      this.preview()?.url;
      this.failed.set(false);
    });
  }
}
