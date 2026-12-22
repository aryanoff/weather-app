import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { Weather } from '../../services/weather';
import { SoundService } from '../../services/sound';

interface BurstRay {
  angle: number;
  dist: number;
  len: number;
  color: string;
}

interface StarPose {
  starTransform: string;
  fillOpacity: number;
  pressScale: number;
  rollProgress: number;
  burstOpacity: number;
  burstRays: BurstRay[];
}

const STAR_PATH =
  'M0 -19Q1 -19 2 -17L7 -7L18 -5Q21 -4 19 -2L11 6L13 17Q13 20 10 18.7L0 13.5L-10 18.7Q-13 20 -13 17L-11 6L-19 -2Q-21 -4 -18 -5L-7 -7L-2 -17Q-1 -19 0 -19Z';

const clamp = (x: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, x));
const lerp = (a: number, b: number, p: number): number => a + (b - a) * p;
const easeOut = (v: number): number => 1 - Math.pow(1 - clamp(v), 3);

function glide(x: number): number {
  const v = clamp(x);
  return v * v * v * (10 + v * (-15 + v * 6));
}

function spring(age: number, speed = 24, z = 0.71): number {
  if (age <= 0) return 0;
  const w = age * speed;
  const k = Math.sqrt(1 - z * z);
  return (
    1 -
    (1 - glide((w - 8) / 4)) *
      Math.exp(-z * w) *
      (Math.cos(w * k) + (z / k) * Math.sin(w * k))
  );
}

function bump(age: number, span = 0.38): number {
  return Math.pow(Math.sin(Math.PI * clamp(age / span)), 2);
}

function computeStarPose(
  v: number,
  age: number,
  press: number,
  dir: number,
  showBurst: boolean,
  roll: number,
): StarPose {
  const vc = clamp(v);
  const kick = bump(age, 0.38);
  const scale = 0.78 + 0.22 * kick;
  const rotDeg = (-0.18 * dir * kick * 180) / Math.PI;
  const bt = showBurst ? age / 0.45 : -1;
  const burstOn = bt >= 0 && bt < 1;
  const burstOpacity = burstOn ? Math.sin(Math.pow(bt, 0.68) * Math.PI) : 0;
  const burstRays: BurstRay[] = [];
  if (burstOn) {
    const d = 24 * (0.45 + 0.9 * (1 - Math.pow(1 - bt, 3)));
    const len = 3 + 6 * Math.sin(Math.PI * bt);
    for (let i = 0; i < 8; i++) {
      burstRays.push({
        angle: i * 45 + 7.5,
        dist: +d.toFixed(2),
        len: +len.toFixed(2),
        color: i % 3 === 1 ? '#f8b02d' : '#ff9700',
      });
    }
  }

  return {
    starTransform: `rotate(${+rotDeg.toFixed(2)}) scale(${+scale.toFixed(4)})`,
    fillOpacity: +vc.toFixed(3),
    pressScale: +(1 - 0.046 * press).toFixed(4),
    rollProgress: +clamp(roll).toFixed(4),
    burstOpacity: +burstOpacity.toFixed(3),
    burstRays,
  };
}

let starSeq = 0;

@Component({
  selector: 'app-favorite-star',
  templateUrl: './favorite-star.html',
  styleUrl: './favorite-star.scss',
})
export class FavoriteStar {
  private readonly weather = inject(Weather);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sound = inject(SoundService);

  readonly starred = input(false);
  /** Real count to display in pill mode (omitted in compact icon mode) */
  readonly count = input<number | null>(null);
  readonly compact = input(false);
  readonly label = input('Toggle favorite');
  readonly titleText = input('');
  readonly toggled = output<void>();

  readonly uid = `wn-star-${++starSeq}`;
  readonly starPath = STAR_PATH;

  readonly prevCount = signal<number | null>(null);
  readonly currCount = signal<number | null>(null);
  readonly rollDir = signal<number>(1);
  readonly pose = signal<StarPose>(computeStarPose(0, 10, 0, 1, false, 1));

  private animFrame = 0;
  private startTime = -60;
  private pressedTime = -60;
  private releasedTime = -60;
  private releasePressure = 0;
  private isPressing = false;
  private fromV = 0;
  private toV = 0;
  private currV = 0;
  private dir = 1;
  private rollFrom = 1;
  private rollStart = -60;
  private initialized = false;

  constructor() {
    effect(() => {
      const target = this.starred() ? 1 : 0;
      const countVal = this.count();
      untracked(() => {
        if (!this.initialized) {
          this.initialized = true;
          this.fromV = this.toV = this.currV = target;
          this.currCount.set(countVal);
          this.prevCount.set(countVal);
          this.pose.set(computeStarPose(target, 10, 0, 1, false, 1));
          return;
        }
        if (target !== this.toV) {
          this.dir = target >= this.toV ? 1 : -1;
          this.fromV = this.currV;
          this.toV = target;
          if (this.shouldReduceMotion()) {
            this.currV = target;
            this.startTime = -60;
            this.pose.set(computeStarPose(target, 10, 0, this.dir, false, 1));
          } else {
            this.startTime = this.nowSec();
            this.scheduleFrame();
          }
        }
        const prev = this.currCount();
        if (countVal !== prev) {
          this.prevCount.set(prev);
          this.currCount.set(countVal);
          this.rollDir.set((countVal ?? 0) >= (prev ?? 0) ? 1 : -1);
          this.rollFrom = 0;
          if (this.shouldReduceMotion()) {
            this.rollStart = -60;
            this.pose.set(
              computeStarPose(this.currV, 10, 0, this.dir, false, 1),
            );
          } else {
            this.rollStart = this.nowSec();
            this.scheduleFrame();
          }
        }
      });
    });

    this.destroyRef.onDestroy(() => {
      if (this.animFrame) cancelAnimationFrame(this.animFrame);
    });
  }

  onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || !event.isPrimary || this.shouldReduceMotion()) return;
    this.isPressing = true;
    this.pressedTime = this.nowSec();
    this.scheduleFrame();
  }

  onPointerUp(): void {
    if (!this.isPressing) return;
    const t = this.nowSec();
    this.isPressing = false;
    this.releasePressure = clamp((t - this.pressedTime) / 0.06, 0.7, 1);
    this.releasedTime = t;
    this.scheduleFrame();
  }

  onClick(event: MouseEvent): void {
    event.stopPropagation();
    this.sound.click('star');
    this.toggled.emit();
  }

  private scheduleFrame(): void {
    if (this.animFrame) return;
    this.animFrame = requestAnimationFrame(() => this.tick());
  }

  private tick(): void {
    this.animFrame = 0;
    const t = this.nowSec();
    const age = Math.max(0, t - this.startTime);
    const rollAge = Math.max(0, t - this.rollStart);
    const v = lerp(this.fromV, this.toV, spring(age, 24, 0.71));
    const roll = this.rollStart < 0 ? 1 : clamp(spring(rollAge, 22, 0.76));
    const press = this.isPressing
      ? easeOut((t - this.pressedTime) / 0.08)
      : this.releasePressure * (1 - easeOut((t - this.releasedTime) / 0.16));

    this.currV = v;
    this.pose.set(
      computeStarPose(v, age, press, this.dir, this.toV > 0 && age < 0.46, roll),
    );

    const moving =
      age < 0.65 ||
      (this.rollStart >= 0 && rollAge < 0.52) ||
      this.isPressing ||
      t - this.releasedTime < 0.22;

    if (moving) {
      this.scheduleFrame();
    } else {
      this.currV = this.toV;
      this.rollFrom = 1;
      this.pose.set(computeStarPose(this.toV, 10, 0, this.dir, false, 1));
    }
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
