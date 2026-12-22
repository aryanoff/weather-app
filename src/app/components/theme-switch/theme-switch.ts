import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { Theme } from '../../services/theme';

const VIEW_W = 116;
const VIEW_H = 48;
const BASE_TRACK_W = 108;
const BASE_TRACK_H = 40;
const CX = VIEW_W / 2;
const CY = VIEW_H / 2;
const ORB_BASE = 32;
const THUMB_MIN = CX - 33;
const THUMB_MAX = CX + 33;

const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const seg = (v: number, a: number, b: number): number => clamp((v - a) / (b - a));
const outCubic = (x: number): number => 1 - Math.pow(1 - clamp(x), 3);
const inCubic = (x: number): number => Math.pow(clamp(x), 3);
const inOutCubic = (x: number): number => {
  const t = clamp(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

function lerpHex(hexA: string, hexB: string, t: number): string {
  const k = clamp(t);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * k);
  return `rgb(${r},${g},${bl})`;
}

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
      const force = (this.target - this.v) * this.stiffness;
      const damp = this.vel * this.damping;
      this.vel += (force - damp) * h;
      this.v += this.vel * h;
    }
    return this.v;
  }

  settled(eps = 0.002): boolean {
    return Math.abs(this.v - this.target) < eps && Math.abs(this.vel) < eps * 3.5;
  }
}

let uidSeq = 0;

@Component({
  selector: 'app-theme-switch',
  templateUrl: './theme-switch.html',
  styleUrl: './theme-switch.scss',
})
export class ThemeSwitch implements AfterViewInit {
  readonly theme = inject(Theme);
  private readonly destroyRef = inject(DestroyRef);

  private readonly svgRef = viewChild<ElementRef<SVGSVGElement>>('svgEl');
  private readonly scaleWrapRef = viewChild<ElementRef<SVGGElement>>('scaleWrap');
  private readonly trackBodyRef = viewChild<ElementRef<SVGRectElement>>('trackBody');
  private readonly trackClipRef = viewChild<ElementRef<SVGRectElement>>('trackClip');
  private readonly trackCrownRef = viewChild<ElementRef<SVGRectElement>>('trackCrown');
  private readonly trackBounceRef = viewChild<ElementRef<SVGRectElement>>('trackBounce');
  private readonly trackCausticRef = viewChild<ElementRef<SVGRectElement>>('trackCaustic');
  private readonly trackBevelRef = viewChild<ElementRef<SVGRectElement>>('trackBevel');
  private readonly solarBgRef = viewChild<ElementRef<SVGRectElement>>('solarBg');
  private readonly lunarBgRef = viewChild<ElementRef<SVGRectElement>>('lunarBg');
  private readonly lightDetailsRef = viewChild<ElementRef<SVGGElement>>('lightDetails');
  private readonly darkDetailsRef = viewChild<ElementRef<SVGGElement>>('darkDetails');
  private readonly thumbBodyRef = viewChild<ElementRef<SVGRectElement>>('thumbBody');
  private readonly celestialRef = viewChild<ElementRef<SVGGElement>>('celestial');
  private readonly sunRaysRef = viewChild<ElementRef<SVGGElement>>('sunRays');
  private readonly moonCutRef = viewChild<ElementRef<SVGCircleElement>>('moonCut');
  private readonly celDiscRef = viewChild<ElementRef<SVGCircleElement>>('celDisc');

  readonly uid = `wn-ts-${++uidSeq}`;
  readonly rays = Array.from({ length: 8 }, (_, i) => {
    const rad = (i * 45 * Math.PI) / 180;
    return {
      x1: (Math.cos(rad) * 7.8).toFixed(2),
      y1: (Math.sin(rad) * 7.8).toFixed(2),
      x2: (Math.cos(rad) * 10.2).toFixed(2),
      y2: (Math.sin(rad) * 10.2).toFixed(2),
    };
  });

  private readonly posSpr = new Spring(this.theme.isDark() ? 1 : 0, 260, 21);
  private readonly scaleSpr = new Spring(1, 340, 24);
  private rafId = 0;
  private lastNow = 0;
  private activePointerId: number | null = null;
  private startX = 0;
  private startPos = 0;
  private moved = false;
  private pointerHandled = false;
  private lastStretch = -1;

  constructor() {
    effect(() => {
      const dark = this.theme.isDark();
      const target = dark ? 1 : 0;
      if (this.activePointerId === null) {
        if (this.prefersReducedMotion()) {
          this.posSpr.snap(target);
          this.scaleSpr.snap(1);
          this.render();
        } else {
          this.posSpr.target = target;
          this.kick();
        }
      }
    });

    this.destroyRef.onDestroy(() => {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    });
  }

  ngAfterViewInit(): void {
    this.render();
  }

  onPointerDown(event: PointerEvent): void {
    const svg = this.svgRef()?.nativeElement;
    if (!svg) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;

    this.activePointerId = event.pointerId;
    this.pointerHandled = false;
    this.startX = this.toSvgX(event.clientX, svg);
    this.startPos = this.posSpr.v;
    this.moved = false;
    svg.setPointerCapture?.(event.pointerId);

    if (!this.prefersReducedMotion()) {
      this.scaleSpr.target = 0.955;
      this.kick();
    }
  }

  onPointerMove(event: PointerEvent): void {
    if (event.pointerId !== this.activePointerId) return;
    const svg = this.svgRef()?.nativeElement;
    if (!svg) return;

    const dx = this.toSvgX(event.clientX, svg) - this.startX;
    if (Math.abs(dx) > 4) this.moved = true;

    if (this.moved) {
      const next = clamp(this.startPos + dx / (THUMB_MAX - THUMB_MIN));
      if (this.prefersReducedMotion()) {
        this.posSpr.snap(next);
        this.render();
      } else {
        this.posSpr.target = next;
        this.kick();
      }
    }
  }

  onPointerUp(event: PointerEvent): void {
    if (event.pointerId !== this.activePointerId) return;
    const svg = this.svgRef()?.nativeElement;
    try {
      svg?.releasePointerCapture?.(event.pointerId);
    } catch {
      // Ignore if pointer capture was already released.
    }

    this.activePointerId = null;
    this.scaleSpr.target = 1;
    this.pointerHandled = true;

    const nextDark = this.moved ? this.posSpr.target >= 0.5 : !this.theme.isDark();
    this.applyDarkState(nextDark);
  }

  onClick(event: MouseEvent): void {
    if (this.pointerHandled && event.detail !== 0) {
      this.pointerHandled = false;
      return;
    }
    this.pointerHandled = false;
    this.applyDarkState(!this.theme.isDark());
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.pointerHandled = true;
      this.applyDarkState(!this.theme.isDark());
    }
  }

  private applyDarkState(dark: boolean): void {
    if (dark !== this.theme.isDark()) {
      this.theme.setMode(dark ? 'dark' : 'light');
    }
    const target = dark ? 1 : 0;
    if (this.prefersReducedMotion()) {
      this.posSpr.snap(target);
      this.scaleSpr.snap(1);
      this.render();
    } else {
      this.posSpr.target = target;
      this.kick();
    }
  }

  private toSvgX(clientX: number, svg: SVGSVGElement): number {
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return CX;
    return ((clientX - rect.left) / rect.width) * VIEW_W;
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

    this.posSpr.step(dt);
    this.scaleSpr.step(dt);
    this.render();

    if (this.activePointerId !== null || !this.posSpr.settled() || !this.scaleSpr.settled()) {
      this.rafId = requestAnimationFrame((n) => this.loop(n));
    }
  }

  private render(): void {
    const p = clamp(this.posSpr.v);
    const vel = Math.abs(this.posSpr.vel);
    const sc = this.scaleSpr.v;

    this.scaleWrapRef()?.nativeElement.setAttribute(
      'transform',
      `translate(${CX},${CY}) scale(${sc.toFixed(4)}) translate(${-CX},${-CY})`,
    );

    const stretch = Math.round(clamp(vel * 0.55, 0, 3.6) * 10) / 10;
    if (stretch !== this.lastStretch) {
      this.lastStretch = stretch;
      const tw = BASE_TRACK_W + stretch;
      const th = BASE_TRACK_H - stretch * 0.18;
      const tx = CX - tw / 2;
      const ty = CY - th / 2;
      const rx = th / 2;

      for (const ref of [
        this.trackBodyRef(),
        this.trackClipRef(),
        this.trackCrownRef(),
        this.trackBounceRef(),
        this.trackBevelRef(),
      ]) {
        const el = ref?.nativeElement;
        if (!el) continue;
        el.setAttribute('x', tx.toFixed(2));
        el.setAttribute('y', ty.toFixed(2));
        el.setAttribute('width', tw.toFixed(2));
        el.setAttribute('height', th.toFixed(2));
        el.setAttribute('rx', rx.toFixed(2));
      }

      const caustic = this.trackCausticRef()?.nativeElement;
      if (caustic) {
        caustic.setAttribute('x', (tx + 1.5).toFixed(2));
        caustic.setAttribute('y', (ty + 1.5).toFixed(2));
        caustic.setAttribute('width', (tw - 3).toFixed(2));
        caustic.setAttribute('height', (th - 3).toFixed(2));
        caustic.setAttribute('rx', Math.max(1, rx - 1.5).toFixed(2));
      }
    }

    this.trackBodyRef()?.nativeElement.setAttribute('fill', lerpHex('#ECEFFE', '#191E32', p));
    this.solarBgRef()?.nativeElement.setAttribute('opacity', (1 - p).toFixed(3));
    this.lunarBgRef()?.nativeElement.setAttribute('opacity', p.toFixed(3));

    const thumbCx = lerp(THUMB_MIN, THUMB_MAX, p);
    const orbW = ORB_BASE + clamp(vel * 2.5, 0, 14);
    const orbH = ORB_BASE - clamp(vel * 0.45, 0, 2.8);
    const orb = this.thumbBodyRef()?.nativeElement;
    if (orb) {
      orb.setAttribute('x', (thumbCx - orbW / 2).toFixed(2));
      orb.setAttribute('y', (CY - orbH / 2).toFixed(2));
      orb.setAttribute('width', orbW.toFixed(2));
      orb.setAttribute('height', orbH.toFixed(2));
      orb.setAttribute('rx', (orbH / 2).toFixed(2));
      orb.setAttribute('fill', lerpHex('#FFFFFF', '#262E4E', p));
    }

    this.celestialRef()?.nativeElement.setAttribute(
      'transform',
      `translate(${thumbCx.toFixed(2)}, ${CY}) rotate(${lerp(0, -135, p).toFixed(1)})`,
    );

    const raysEl = this.sunRaysRef()?.nativeElement;
    if (raysEl) {
      raysEl.setAttribute('opacity', (1 - outCubic(clamp(p * 1.6))).toFixed(3));
      raysEl.setAttribute('transform', `scale(${lerp(1, 0.3, inCubic(clamp(p * 1.4))).toFixed(3)})`);
    }

    const cut = this.moonCutRef()?.nativeElement;
    if (cut) {
      cut.setAttribute('cx', lerp(13, 3.2, inOutCubic(p)).toFixed(2));
      cut.setAttribute('cy', lerp(-11, -2.5, inOutCubic(p)).toFixed(2));
      cut.setAttribute('r', lerp(3.5, 6.8, inOutCubic(p)).toFixed(2));
    }

    const disc = this.celDiscRef()?.nativeElement;
    if (disc) {
      disc.setAttribute('fill', lerpHex('#F59E0B', '#E2ECFF', p));
      disc.setAttribute('r', lerp(6.0, 7.6, p).toFixed(2));
    }

    this.lightDetailsRef()?.nativeElement.setAttribute('opacity', (1 - outCubic(seg(p, 0.1, 0.55))).toFixed(3));
    this.darkDetailsRef()?.nativeElement.setAttribute('opacity', outCubic(seg(p, 0.45, 0.92)).toFixed(3));
  }
}
