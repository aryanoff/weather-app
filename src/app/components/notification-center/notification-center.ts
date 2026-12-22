import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import {
  LucideBell,
  LucideCloudRain,
  LucideSun,
  LucideThermometer,
  LucideWind,
  LucideActivity,
  LucideCheck,
} from '@lucide/angular';
import { AirQuality } from '../../services/air-quality';
import { Location } from '../../services/location';
import { SoundService } from '../../services/sound';
import { Weather } from '../../services/weather';
import {
  formatNumber,
  formatWindSpeed,
  temperatureUnitLabel,
} from '../../utils/weather.utils';

export type AlertTone = 'rain' | 'uv' | 'wind' | 'aqi' | 'temp';

export interface WeatherAlert {
  id: string;
  key: string;
  title: string;
  detail: string;
  tone: AlertTone;
}

interface EnvelopePose {
  /** Root translateY + scale for soft tactile press */
  rootTransform: string;
  /** Left back fanned envelope transform */
  leftTransform: string;
  /** Right back fanned envelope transform */
  rightTransform: string;
  /** Open inner flap scaleY (visible behind rising letter when q >= 0.5) */
  openFlapVisible: boolean;
  openFlapScaleY: number;
  /** Closed front flap scaleY (visible in front when q < 0.5) */
  closedFlapVisible: boolean;
  closedFlapScaleY: number;
  /** Rising weather letter inside envelope */
  letterY: number;
  letterOpacity: number;
  /** Floating corner badge pop scale + color transition */
  badgeScale: number;
  badgeFill: string;
  showCount: boolean;
  countOpacity: number;
  checkOpacity: number;
  checkDashOffset: number;
}

const STORAGE_KEY = 'weather-now.read-alerts.v1';
const CHECK_LEN = 24;

const clamp = (x: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, x));
const lerp = (a: number, b: number, p: number): number => a + (b - a) * p;
const easeOutCubic = (v: number): number => 1 - Math.pow(1 - clamp(v), 3);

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

function bump(age: number, span = 0.35): number {
  return Math.pow(Math.sin(Math.PI * clamp(age / span)), 2);
}

function blendHex(from: string, to: string, amount: number): string {
  const t = clamp(amount);
  const c = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  const r = Math.round(lerp(c(from, 1), c(to, 1), t));
  const g = Math.round(lerp(c(from, 3), c(to, 3), t));
  const b = Math.round(lerp(c(from, 5), c(to, 5), t));
  return `rgb(${r},${g},${b})`;
}

function loadReadKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((k) => typeof k === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveReadKeys(keys: Set<string>): void {
  try {
    // Keep storage bounded to recent 60 alert keys
    const list = Array.from(keys).slice(-60);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function computePose(v: number, q: number, press: number, age: number): EnvelopePose {
  const vc = clamp(v);
  const qc = clamp(q);
  const radToDeg = 180 / Math.PI;
  const sideDist = 26 + 21 * vc;
  const sideY = 4 + 9 * vc;
  const sideAngle = (0.19 + 0.14 * vc) * radToDeg;
  const cosQ = Math.cos(qc * Math.PI);
  const badgePop = 1 + 0.11 * bump(age, 0.35);

  return {
    rootTransform: `translate(135 ${+(75 - 4 * press).toFixed(2)}) scale(${+(1 - 0.036 * press).toFixed(4)})`,
    leftTransform: `translate(${+(-sideDist).toFixed(2)} ${+sideY.toFixed(2)}) rotate(${+(-sideAngle).toFixed(2)}) scale(0.8)`,
    rightTransform: `translate(${+sideDist.toFixed(2)} ${+sideY.toFixed(2)}) rotate(${+sideAngle.toFixed(2)}) scale(0.8)`,
    openFlapVisible: qc >= 0.48,
    openFlapScaleY: Math.max(0.01, +(-cosQ).toFixed(4)),
    closedFlapVisible: qc < 0.5,
    closedFlapScaleY: Math.max(0.01, +cosQ.toFixed(4)),
    letterY: +(17 - 35 * vc).toFixed(2),
    letterOpacity: +vc.toFixed(3),
    badgeScale: +badgePop.toFixed(4),
    badgeFill: blendHex('#db3a51', '#087c67', vc),
    showCount: vc < 0.5,
    countOpacity: +clamp(1 - vc * 2.2).toFixed(3),
    checkOpacity: +clamp((vc - 0.3) / 0.35).toFixed(3),
    checkDashOffset: +(CHECK_LEN * (1 - vc)).toFixed(2),
  };
}

@Component({
  selector: 'app-notification-center',
  imports: [
    LucideActivity,
    LucideBell,
    LucideCheck,
    LucideCloudRain,
    LucideSun,
    LucideThermometer,
    LucideWind,
  ],
  templateUrl: './notification-center.html',
  styleUrl: './notification-center.scss',
})
export class NotificationCenter {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly weather = inject(Weather);
  private readonly air = inject(AirQuality);
  private readonly locations = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sound = inject(SoundService);

  readonly isOpen = signal(false);
  readonly readKeys = signal<Set<string>>(loadReadKeys());
  readonly bellRing = signal(false);

  private readonly alertsEnabled = this.weather.notifications;

  readonly alerts = computed<WeatherAlert[]>(() => {
    if (!this.alertsEnabled()) return [];
    const today = this.weather.dailyForecast()[0];
    const tomorrow = this.weather.dailyForecast()[1];
    const aqi = this.air.current()?.us_aqi;
    const loc = this.locations.locationLabel();
    const windUnit = this.weather.windUnit();
    const tempUnit = this.weather.temperatureUnit();
    const dayKey = today?.time ?? 'today';
    const items: WeatherAlert[] = [];

    if (today?.precipitation_probability_max != null && today.precipitation_probability_max >= 60) {
      items.push({
        id: 'rain',
        key: `${loc}|${dayKey}|rain`,
        title: 'Rain likely today',
        detail: `${Math.round(today.precipitation_probability_max)}% chance of precipitation.`,
        tone: 'rain',
      });
    }
    if (today?.uv_index_max != null && today.uv_index_max >= 6) {
      items.push({
        id: 'uv',
        key: `${loc}|${dayKey}|uv`,
        title: 'High UV index',
        detail: `Peak UV of ${formatNumber(today.uv_index_max, 1)} forecast today.`,
        tone: 'uv',
      });
    }
    if (today?.wind_gusts_10m_max != null && today.wind_gusts_10m_max >= 40) {
      items.push({
        id: 'wind',
        key: `${loc}|${dayKey}|wind`,
        title: 'Strong wind gusts',
        detail: `Gusts up to ${formatWindSpeed(today.wind_gusts_10m_max, windUnit, 0)} expected.`,
        tone: 'wind',
      });
    }
    if (aqi != null && aqi > 100) {
      items.push({
        id: 'aqi',
        key: `${loc}|${dayKey}|aqi`,
        title: 'Elevated air quality',
        detail: `US AQI is ${Math.round(aqi)}. Check the air quality view.`,
        tone: 'aqi',
      });
    }
    if (
      today?.temperature_2m_max != null &&
      tomorrow?.temperature_2m_max != null &&
      Math.abs(today.temperature_2m_max - tomorrow.temperature_2m_max) >= 8
    ) {
      const rawDiff = tomorrow.temperature_2m_max - today.temperature_2m_max;
      const diff = tempUnit === 'fahrenheit' ? (rawDiff * 9) / 5 : rawDiff;
      const direction = diff > 0 ? 'warmer' : 'cooler';
      items.push({
        id: 'temp',
        key: `${loc}|${dayKey}|temp`,
        title: 'Temperature shift ahead',
        detail: `Tomorrow is ${formatNumber(Math.abs(diff), 0)}${temperatureUnitLabel(tempUnit)} ${direction}.`,
        tone: 'temp',
      });
    }

    return items;
  });

  readonly alertItems = computed(() => {
    const read = this.readKeys();
    return this.alerts().map((item) => ({ ...item, read: read.has(item.key) }));
  });

  readonly unreadCount = computed(
    () => this.alertItems().filter((item) => !item.read).length,
  );

  readonly allRead = computed(
    () => this.alerts().length === 0 || this.unreadCount() === 0,
  );

  readonly alertsPaused = computed(() => !this.alertsEnabled());

  /** Animated SVG envelope pose driven by exact Inbox.mount("read") spring physics */
  readonly pose = signal<EnvelopePose>(computePose(1, 1, 0, 10));

  readonly liveAnnouncement = signal('');

  // Animation state (mirrors Inbox src/motion.ts)
  private animFrame = 0;
  private valueTarget = 1;
  private valueFrom = 1;
  private startTime = -60;
  private pressedTime = -60;
  private releasedTime = -60;
  private releasePressure = 0;
  private isPressing = false;
  private currentV = 1;
  private lastUnread = 0;
  private ringTimer: ReturnType<typeof setTimeout> | null = null;
  private initializedTarget = false;

  constructor() {
    // Sync envelope spring animation whenever allRead changes
    effect(() => {
      const target = this.allRead() ? 1 : 0;
      const unread = this.unreadCount();
      untracked(() => {
        if (!this.initializedTarget) {
          this.initializedTarget = true;
          this.valueTarget = target;
          this.valueFrom = target;
          this.currentV = target;
          this.lastUnread = unread;
          this.pose.set(computePose(target, target, 0, 10));
          return;
        }
        if (unread > this.lastUnread) {
          this.triggerBellRing();
        }
        this.lastUnread = unread;
        if (target !== this.valueTarget) {
          this.animateTo(target);
        }
      });
    });

    // Outside click listener to close panel cleanly
    const onPointerDown = (event: PointerEvent) => {
      if (!this.isOpen()) return;
      const target = event.target as Node | null;
      if (target && !this.host.nativeElement.contains(target)) {
        this.isOpen.set(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);

    this.destroyRef.onDestroy(() => {
      document.removeEventListener('pointerdown', onPointerDown);
      if (this.animFrame) cancelAnimationFrame(this.animFrame);
      if (this.ringTimer) clearTimeout(this.ringTimer);
    });
  }

  togglePanel(): void {
    this.isOpen.update((open) => !open);
  }

  closePanel(): void {
    this.isOpen.set(false);
  }

  onEnvelopePointerDown(event: PointerEvent): void {
    if (event.button !== 0 || !event.isPrimary) return;
    if (this.shouldReduceMotion()) return;
    this.isPressing = true;
    this.pressedTime = this.nowSec();
    this.scheduleFrame();
  }

  onEnvelopePointerUp(): void {
    if (!this.isPressing) return;
    const t = this.nowSec();
    this.isPressing = false;
    this.releasePressure = clamp((t - this.pressedTime) / 0.06, 0.7, 1);
    this.releasedTime = t;
    this.scheduleFrame();
  }

  toggleAllRead(): void {
    this.sound.click('read');
    const items = this.alerts();
    if (!items.length) {
      // Serene playful spring bump even when all caught up
      if (!this.shouldReduceMotion()) {
        this.valueFrom = this.currentV;
        this.startTime = this.nowSec();
        this.scheduleFrame();
      }
      this.liveAnnouncement.set('No active weather alerts.');
      return;
    }

    const next = new Set(this.readKeys());
    if (this.allRead()) {
      for (const item of items) next.delete(item.key);
      this.liveAnnouncement.set(`${items.length} unread weather alerts.`);
    } else {
      for (const item of items) next.add(item.key);
      this.liveAnnouncement.set('All weather alerts marked as read.');
    }
    this.readKeys.set(next);
    saveReadKeys(next);
  }

  toggleItemRead(item: WeatherAlert): void {
    const next = new Set(this.readKeys());
    if (next.has(item.key)) {
      next.delete(item.key);
      this.liveAnnouncement.set(`${item.title} marked unread.`);
    } else {
      next.add(item.key);
      this.liveAnnouncement.set(`${item.title} marked read.`);
    }
    this.readKeys.set(next);
    saveReadKeys(next);
  }

  private animateTo(target: number): void {
    this.valueFrom = this.currentV;
    this.valueTarget = target;
    if (this.shouldReduceMotion()) {
      this.currentV = target;
      this.startTime = -60;
      this.pose.set(computePose(target, target, 0, 10));
      return;
    }
    this.startTime = this.nowSec();
    this.scheduleFrame();
  }

  private scheduleFrame(): void {
    if (this.animFrame) return;
    this.animFrame = requestAnimationFrame(() => this.tick());
  }

  private tick(): void {
    this.animFrame = 0;
    const t = this.nowSec();
    const age = Math.max(0, t - this.startTime);
    const v = lerp(this.valueFrom, this.valueTarget, spring(age, 24, 0.71));
    const q = this.valueTarget ? clamp(age / 0.21) : clamp(v);
    const press = this.isPressing
      ? easeOutCubic((t - this.pressedTime) / 0.08)
      : this.releasePressure * (1 - easeOutCubic((t - this.releasedTime) / 0.16));

    this.currentV = v;
    this.pose.set(computePose(v, q, press, age));

    const moving = age < 1.2 || this.isPressing || t - this.releasedTime < 0.22;
    if (moving) {
      this.scheduleFrame();
    } else {
      this.currentV = this.valueTarget;
      this.pose.set(computePose(this.valueTarget, this.valueTarget, 0, 10));
    }
  }

  private triggerBellRing(): void {
    if (this.shouldReduceMotion()) return;
    this.bellRing.set(true);
    if (this.ringTimer) clearTimeout(this.ringTimer);
    this.ringTimer = setTimeout(() => this.bellRing.set(false), 900);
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
