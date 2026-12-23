import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';
import { ForecastDay } from '../../models/weather.models';
import { formatForecastDate } from '../../utils/weather.utils';

const WINDOW_SIZE = 7;

class Spring {
  v: number;
  target: number;
  vel = 0;

  constructor(initial: number, private readonly stiffness: number, private readonly damping: number) {
    this.v = initial;
    this.target = initial;
  }

  snap(val: number): void {
    this.v = val;
    this.target = val;
    this.vel = 0;
  }

  step(dt: number): number {
    const steps = dt > 0.02 ? 2 : 1;
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.vel += ((this.target - this.v) * this.stiffness - this.vel * this.damping) * h;
      this.v += this.vel * h;
    }
    return this.v;
  }

  settled(eps = 0.08): boolean {
    return Math.abs(this.v - this.target) < eps && Math.abs(this.vel) < eps * 3.5;
  }
}

@Component({
  selector: 'app-date-pagination',
  imports: [LucideChevronLeft, LucideChevronRight],
  templateUrl: './date-pagination.html',
  styleUrl: './date-pagination.scss',
})
export class DatePagination implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly itemsWrapRef = viewChild<ElementRef<HTMLDivElement>>('itemsWrap');
  private readonly lensRef = viewChild<ElementRef<HTMLSpanElement>>('lens');
  private readonly tipRef = viewChild<ElementRef<HTMLDivElement>>('tip');

  readonly days = input.required<ForecastDay[]>();
  readonly selectedTime = input<string | null>(null);
  readonly selectDay = output<string>();

  private readonly leadSpr = new Spring(0, 185, 20);
  private readonly trailSpr = new Spring(0, 108, 16);
  private readonly tipSpr = new Spring(0, 150, 17);
  private rafId = 0;
  private lastNow = 0;
  private hideTipTimer: ReturnType<typeof setTimeout> | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private initialized = false;

  readonly windowStart = signal(0);

  readonly activeIndex = computed(() => {
    const list = this.days();
    if (!list.length) return 0;
    const target = this.selectedTime();
    const idx = target ? list.findIndex((d) => d.time === target) : 0;
    return idx >= 0 ? idx : 0;
  });

  readonly visibleDays = computed(() => {
    const list = this.days();
    const start = Math.max(0, Math.min(this.windowStart(), Math.max(0, list.length - WINDOW_SIZE)));
    return list.slice(start, start + WINDOW_SIZE).map((day, offset) => ({
      day,
      globalIndex: start + offset,
      shortWeekday: formatForecastDate(day.time, { weekday: 'short' }),
      dayNum: formatForecastDate(day.time, { day: 'numeric' }),
    }));
  });

  readonly activeDay = computed(() => this.days()[this.activeIndex()] ?? null);

  readonly tipText = computed(() => {
    const day = this.activeDay();
    if (!day) return '';
    return `${formatForecastDate(day.time, { weekday: 'short', month: 'short', day: 'numeric' })} · ${this.activeIndex() + 1}/${this.days().length}`;
  });

  readonly footerLabel = computed(() => {
    const day = this.activeDay();
    if (!day) return '';
    return `Viewing ${formatForecastDate(day.time, { weekday: 'long', month: 'short', day: 'numeric' })} · Day ${this.activeIndex() + 1} of ${this.days().length}`;
  });

  readonly canPrev = computed(() => this.activeIndex() > 0);
  readonly canNext = computed(() => this.activeIndex() < this.days().length - 1);

  constructor() {
    effect(() => {
      const idx = this.activeIndex();
      const total = this.days().length;
      const start = this.windowStart();

      if (idx < start) {
        this.windowStart.set(idx);
      } else if (idx >= start + WINDOW_SIZE) {
        this.windowStart.set(Math.max(0, Math.min(total - WINDOW_SIZE, idx - WINDOW_SIZE + 1)));
      } else if (start > Math.max(0, total - WINDOW_SIZE)) {
        this.windowStart.set(Math.max(0, total - WINDOW_SIZE));
      }

      if (this.initialized) {
        queueMicrotask(() => this.moveLensToActive(true));
      }
    });

    this.destroyRef.onDestroy(() => {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.hideTipTimer) clearTimeout(this.hideTipTimer);
      this.resizeObserver?.disconnect();
    });
  }

  ngAfterViewInit(): void {
    this.initialized = true;
    this.moveLensToActive(false, true);

    const wrap = this.itemsWrapRef()?.nativeElement;
    if (wrap && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.moveLensToActive(false, true));
      this.resizeObserver.observe(wrap);
    }
  }

  pick(index: number): void {
    const list = this.days();
    const clamped = Math.max(0, Math.min(list.length - 1, index));
    const day = list[clamped];
    if (!day) return;
    this.selectDay.emit(day.time);
    this.showTipTemporarily();
  }

  step(delta: number): void {
    this.pick(this.activeIndex() + delta);
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.step(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.step(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      this.pick(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      this.pick(this.days().length - 1);
    }
  }

  private showTipTemporarily(): void {
    if (this.hideTipTimer) clearTimeout(this.hideTipTimer);
    this.tipSpr.target = 1;
    this.kick();
    this.hideTipTimer = setTimeout(() => {
      this.tipSpr.target = 0;
      this.hideTipTimer = null;
      this.kick();
    }, 1800);
  }

  private moveLensToActive(showTip: boolean, snap = false): void {
    const wrap = this.itemsWrapRef()?.nativeElement;
    if (!wrap) return;
    const localIdx = this.activeIndex() - this.windowStart();
    const buttons = wrap.querySelectorAll<HTMLButtonElement>('.day-btn');
    const activeBtn = buttons[localIdx];
    if (!activeBtn) return;

    const targetCenter = activeBtn.offsetLeft + activeBtn.offsetWidth / 2;

    if (snap || this.prefersReducedMotion()) {
      this.leadSpr.snap(targetCenter);
      this.trailSpr.snap(targetCenter);
      this.tipSpr.snap(showTip ? 1 : 0);
      this.render();
      return;
    }

    this.leadSpr.target = targetCenter;
    this.trailSpr.target = targetCenter;
    if (showTip) this.showTipTemporarily();
    else this.kick();
  }

  private prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  }

  private kick(): void {
    if (this.rafId || typeof requestAnimationFrame === 'undefined') return;
    this.lastNow = performance.now();
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  private loop(now: number): void {
    this.rafId = 0;
    const dt = Math.min(0.033, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;

    this.leadSpr.step(dt);
    this.trailSpr.step(dt);
    this.tipSpr.step(dt);
    this.render();

    if (!this.leadSpr.settled() || !this.trailSpr.settled() || !this.tipSpr.settled(0.01)) {
      this.rafId = requestAnimationFrame((n) => this.loop(n));
    }
  }

  private render(): void {
    const lens = this.lensRef()?.nativeElement;
    const wrap = this.itemsWrapRef()?.nativeElement;
    if (!lens || !wrap) return;

    const sampleBtn = wrap.querySelector<HTMLButtonElement>('.day-btn');
    const baseW = sampleBtn ? sampleBtn.offsetWidth : 54;
    const xLead = this.leadSpr.v;
    const xTrail = this.trailSpr.v;
    const xMin = Math.min(xLead, xTrail);
    const stretch = Math.abs(xLead - xTrail);
    const scaleY = Math.max(0.84, 1 - stretch * 0.0014);

    lens.style.width = `${(baseW + stretch).toFixed(1)}px`;
    lens.style.transform = `translateX(${(xMin - baseW / 2).toFixed(1)}px) scaleY(${scaleY.toFixed(3)})`;

    const tip = this.tipRef()?.nativeElement;
    if (tip) {
      const tipP = Math.max(0, Math.min(1, this.tipSpr.v));
      const yOffset = (1 - tipP) * 14;
      const wrapW = wrap.clientWidth;
      const halfTip = tip.offsetWidth / 2;
      const clampedX =
        wrapW > 0 && halfTip > 0 && wrapW > halfTip * 2
          ? Math.max(halfTip, Math.min(wrapW - halfTip, xLead))
          : xLead;
      tip.style.opacity = tipP.toFixed(3);
      tip.style.transform = `translate(${clampedX.toFixed(1)}px, ${yOffset.toFixed(1)}px) translateX(-50%) scale(${(0.86 + tipP * 0.14).toFixed(3)})`;
    }
  }
}
