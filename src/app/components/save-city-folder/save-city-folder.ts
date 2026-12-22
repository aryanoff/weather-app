import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { CityDrag } from '../../services/city-drag';
import { Location } from '../../services/location';
import { SavedCities } from '../../services/saved-cities';
import { Weather } from '../../services/weather';
import { SoundService } from '../../services/sound';
import { WeatherLocation } from '../../models/weather.models';

interface BurstRay {
  angle: number;
  dist: number;
  len: number;
  color: string;
}

interface FolderPose {
  folderTransform: string;
  lidTransform: string;
  lidScaleY: number;
  sheetTransform: string;
  sheetOpacity: number;
  sheetBehindLid: boolean;
  guideOpacity: number;
  burstOpacity: number;
  burstRays: BurstRay[];
}

const clamp = (x: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, x));
const lerp = (a: number, b: number, p: number): number => a + (b - a) * p;
const easeOut = (v: number): number => 1 - Math.pow(1 - clamp(v), 3);

function glide(x: number): number {
  const v = clamp(x);
  return v * v * v * (10 + v * (-15 + v * 6));
}

function bump(age: number, span = 0.34): number {
  return Math.pow(Math.sin(Math.PI * clamp(age / span)), 2);
}

function computePose(
  alreadySaved: boolean,
  dragging: boolean,
  offsetX: number,
  offsetY: number,
  hold: number,
  externalOver: boolean,
  age: number,
  hasOrigin: boolean,
  originX: number,
  originY: number,
  press: number,
): FolderPose {
  const dur = hasOrigin ? 0.2 : 0.34;
  const v = alreadySaved ? glide(age / dur) : 0;
  const lift = dragging ? Math.sin(clamp(hold) * Math.PI) : Math.sin(v * Math.PI);
  const open = externalOver
    ? 0.92
    : dragging
      ? glide(hold * 1.5)
      : alreadySaved && hasOrigin
        ? 1 - easeOut(age / 0.34)
        : alreadySaved
          ? bump(age, 0.44)
          : 0;
  const extra = alreadySaved ? bump(age - dur * 0.85, 0.35) : 0;

  const sheetX = dragging ? 69 + offsetX : lerp(69 + (hasOrigin ? originX : 0), 186, v);
  const sheetY = dragging
    ? 72 + offsetY
    : lerp(72 + (hasOrigin ? originY : 0), 78, v) - (hasOrigin ? 0 : 34 * lift);
  const sheetScale = 0.96 + 0.04 * lift - 0.22 * v;
  const sheetRotDeg = ((-0.1 + 0.18 * lift) * 180) / Math.PI;
  const sheetOpacity = alreadySaved ? 1 - glide((age - dur * 0.78) / 0.16) : 1;

  const cx = 186 - 50 * (alreadySaved ? glide((age - dur * 0.9) / 0.31) : 0);
  const folderScale = 1 + 0.048 * open;
  const lidScaleY = +(1 - 0.22 * open).toFixed(4);
  const bt = alreadySaved ? (age - dur * 0.91) / 0.42 : -1;
  const burstOn = bt >= 0 && bt < 1;
  const burstOpacity = burstOn ? Math.sin(Math.pow(bt, 0.68) * Math.PI) : 0;
  const burstRays: BurstRay[] = [];
  if (burstOn) {
    const d = 40 * (0.45 + 0.9 * (1 - Math.pow(1 - bt, 3)));
    const len = 3 + 6 * Math.sin(Math.PI * bt);
    for (let i = 0; i < 8; i++) {
      burstRays.push({
        angle: i * 45 + 7.5,
        dist: +d.toFixed(2),
        len: +len.toFixed(2),
        color: i % 3 === 1 ? '#f8b02d' : '#5d63ff',
      });
    }
  }

  return {
    folderTransform: `translate(${+cx.toFixed(2)} ${+(70 + extra * 4).toFixed(2)}) scale(${+folderScale.toFixed(4)})`,
    lidTransform: `translate(${+cx.toFixed(2)} ${+(76 + extra * 4 + open * 7).toFixed(2)}) scale(${+(1 + 0.06 * open).toFixed(4)} ${lidScaleY})`,
    lidScaleY,
    sheetTransform: `translate(${+sheetX.toFixed(2)} ${+sheetY.toFixed(2)}) rotate(${+sheetRotDeg.toFixed(2)}) scale(${+sheetScale.toFixed(4)})`,
    sheetOpacity: +(press > 0 ? Math.min(1, sheetOpacity) : sheetOpacity).toFixed(3),
    sheetBehindLid: (alreadySaved && (hasOrigin || v > 0.67)) || hold > 0.78,
    guideOpacity: +(1 - clamp(alreadySaved ? 1 : hold * 2)).toFixed(3),
    burstOpacity: +burstOpacity.toFixed(3),
    burstRays,
  };
}

let folderSeq = 0;

@Component({
  selector: 'app-save-city-folder',
  templateUrl: './save-city-folder.html',
  styleUrl: './save-city-folder.scss',
})
export class SaveCityFolder {
  readonly cities = inject(SavedCities);
  readonly location = inject(Location);
  readonly weather = inject(Weather);
  readonly drag = inject(CityDrag);
  private readonly sound = inject(SoundService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly svgRef = viewChild<ElementRef<SVGSVGElement>>('svgEl');

  readonly uid = `wn-folder-${++folderSeq}`;
  readonly isExternalOver = signal(false);
  readonly isDraggingLocal = signal(false);
  readonly feedback = signal('');
  readonly pose = signal<FolderPose>(
    computePose(false, false, 0, 0, 0, false, 10, false, 0, 0, 0),
  );

  readonly currentCity = this.location.selectedLocation;
  readonly isAlreadySaved = computed(() => {
    const cur = this.currentCity();
    return cur.name === 'Current Location' || this.cities.contains(cur);
  });
  readonly isFull = computed(() => this.cities.cities().length >= 12);
  readonly canSaveCurrent = computed(() => !this.isAlreadySaved() && !this.isFull());

  readonly shortTag = computed(() => {
    const name = this.currentCity().name.trim();
    return (name.slice(0, 3) || 'MAP').toUpperCase();
  });

  readonly cityBadgeLabel = computed(() => {
    const count = this.cities.cities().length;
    return count === 1 ? '1 city' : `${count} cities`;
  });

  private animFrame = 0;
  private startX = 0;
  private startY = 0;
  private offsetX = 0;
  private offsetY = 0;
  private hold = 0;
  private moved = false;
  private activePointerId: number | null = null;
  private animStart = -60;
  private hasOrigin = false;
  private originX = 0;
  private originY = 0;
  private celebrating = false;
  private initialized = false;

  constructor() {
    // Re-sync resting pose whenever saved state or external drag changes
    effect(() => {
      const saved = this.isAlreadySaved();
      const extOver = this.isExternalOver();
      const tick = this.drag.savedTick();
      untracked(() => {
        if (!this.initialized) {
          this.initialized = true;
          this.celebrating = saved;
          this.pose.set(computePose(saved, false, 0, 0, 0, false, 10, false, 0, 0, 0));
          return;
        }
        if (tick > 0 && !this.isDraggingLocal()) {
          this.triggerCelebrate(false, 0, 0);
          return;
        }
        if (!this.isDraggingLocal()) {
          const age = this.celebrating ? this.nowSec() - this.animStart : 10;
          this.pose.set(computePose(saved, false, 0, 0, 0, extOver, age, this.hasOrigin, this.originX, this.originY, 0));
          if (extOver) this.scheduleFrame();
        }
      });
    });

    this.destroyRef.onDestroy(() => {
      if (this.animFrame) cancelAnimationFrame(this.animFrame);
    });
  }

  onPointerDown(event: PointerEvent): void {
    if (!this.canSaveCurrent() || event.button !== 0 || !event.isPrimary) return;
    const pt = this.toSvgCoords(event.clientX, event.clientY);
    if (!pt) return;
    this.activePointerId = event.pointerId;
    this.startX = pt.x;
    this.startY = pt.y;
    this.offsetX = 0;
    this.offsetY = 0;
    this.hold = 0;
    this.moved = false;
    this.isDraggingLocal.set(true);
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.scheduleFrame();
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.isDraggingLocal() || event.pointerId !== this.activePointerId) return;
    const pt = this.toSvgCoords(event.clientX, event.clientY);
    if (!pt) return;
    const dx = pt.x - this.startX;
    const dy = pt.y - this.startY;
    if (Math.hypot(dx, dy) > 6) this.moved = true;
    this.offsetX = clamp(dx, -24, 152);
    this.offsetY = clamp(dy, -36, 32);
    this.hold = clamp((this.offsetX + 14) / 128, 0.05, 1);
    this.scheduleFrame();
  }

  onPointerUp(event: PointerEvent): void {
    if (!this.isDraggingLocal() || event.pointerId !== this.activePointerId) return;
    const pt = this.toSvgCoords(event.clientX, event.clientY);
    const target = event.currentTarget as HTMLElement;
    if (target.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }
    this.activePointerId = null;
    this.isDraggingLocal.set(false);

    const droppedInFolder = !!pt && pt.x >= 132 && pt.x <= 258 && pt.y >= 20 && pt.y <= 128;
    const shouldSave = this.canSaveCurrent() && (!this.moved || droppedInFolder);

    if (shouldSave) {
      const ox = this.moved ? this.offsetX : 0;
      const oy = this.moved ? this.offsetY : 0;
      this.saveCity(this.currentCity(), this.moved, ox, oy);
    } else {
      this.offsetX = 0;
      this.offsetY = 0;
      this.hold = 0;
      this.pose.set(computePose(this.isAlreadySaved(), false, 0, 0, 0, false, 10, false, 0, 0, 0));
    }
  }

  onKeyActivate(event: KeyboardEvent): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (this.canSaveCurrent()) {
      this.saveCity(this.currentCity(), false, 0, 0);
    }
  }

  // HTML5 Drop Zone handlers for cities dragged directly from Live Search
  onDragOver(event: DragEvent): void {
    const hasCity =
      this.drag.draggingCity() != null ||
      !!event.dataTransfer?.types?.includes('application/x-weather-city');
    if (!hasCity) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    this.isExternalOver.set(true);
    this.drag.setOverFolder(true);
  }

  onDragLeave(event: DragEvent): void {
    const el = event.currentTarget as HTMLElement;
    const related = event.relatedTarget as Node | null;
    if (related && el.contains(related)) return;
    this.isExternalOver.set(false);
    this.drag.setOverFolder(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isExternalOver.set(false);
    this.drag.setOverFolder(false);
    let city: WeatherLocation | null = this.drag.draggingCity();
    if (!city && event.dataTransfer) {
      const raw = event.dataTransfer.getData('application/x-weather-city');
      if (raw) {
        try {
          city = JSON.parse(raw) as WeatherLocation;
        } catch {
          city = null;
        }
      }
    }
    this.drag.end();
    if (city) {
      if (this.cities.contains(city)) {
        this.feedback.set(`${city.name} is already saved.`);
      } else if (this.isFull()) {
        this.feedback.set('Maximum 12 saved cities reached.');
      } else {
        this.saveCity(city, false, 0, 0);
      }
    }
  }

  private saveCity(city: WeatherLocation, hasOrigin: boolean, ox: number, oy: number): void {
    this.sound.click('save');
    this.cities.add(city);
    this.feedback.set(`Saved ${city.name} to your cities!`);
    this.triggerCelebrate(hasOrigin, ox, oy);
  }

  private triggerCelebrate(hasOrigin: boolean, ox: number, oy: number): void {
    this.hasOrigin = hasOrigin;
    this.originX = ox;
    this.originY = oy;
    this.offsetX = 0;
    this.offsetY = 0;
    this.hold = 0;
    this.celebrating = true;
    if (this.shouldReduceMotion()) {
      this.animStart = -60;
      this.pose.set(computePose(true, false, 0, 0, 0, false, 10, false, 0, 0, 0));
      return;
    }
    this.animStart = this.nowSec();
    this.scheduleFrame();
  }

  private scheduleFrame(): void {
    if (this.animFrame) return;
    this.animFrame = requestAnimationFrame(() => this.tick());
  }

  private tick(): void {
    this.animFrame = 0;
    const age = this.celebrating ? Math.max(0, this.nowSec() - this.animStart) : 10;
    this.pose.set(
      computePose(
        this.isAlreadySaved() || this.celebrating,
        this.isDraggingLocal(),
        this.offsetX,
        this.offsetY,
        this.hold,
        this.isExternalOver(),
        age,
        this.hasOrigin,
        this.originX,
        this.originY,
        this.isDraggingLocal() ? 0.45 : 0,
      ),
    );
    if ((this.celebrating && age < 0.95) || this.isDraggingLocal()) {
      this.scheduleFrame();
    } else if (this.celebrating) {
      this.celebrating = false;
      this.pose.set(
        computePose(this.isAlreadySaved(), false, 0, 0, 0, this.isExternalOver(), 10, false, 0, 0, 0),
      );
    }
  }

  private toSvgCoords(clientX: number, clientY: number): { x: number; y: number } | null {
    const svg = this.svgRef()?.nativeElement;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 272,
      y: ((clientY - rect.top) / rect.height) * 140,
    };
  }

  private shouldReduceMotion(): boolean {
    return (
      !this.weather.animations() ||
      this.weather.reducedMotion() ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  private nowSec(): number {
    return typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000;
  }
}
