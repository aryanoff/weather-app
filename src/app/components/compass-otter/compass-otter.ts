import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { LucideArrowLeft } from '@lucide/angular';
import { Theme } from '../../services/theme';
import {
  DT,
  OtterKick,
  OtterRenderer,
  OtterState,
  RIG,
  blinkAt,
  newOtterState,
  stepOtter,
} from './otter-rig';

@Component({
  selector: 'app-compass-otter',
  imports: [LucideArrowLeft],
  templateUrl: './compass-otter.html',
  styleUrl: './compass-otter.scss',
})
export class CompassOtter implements AfterViewInit {
  private readonly theme = inject(Theme);
  private readonly destroyRef = inject(DestroyRef);
  private readonly stageRef = viewChild<ElementRef<HTMLDivElement>>('stage');
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  readonly code = input('404');
  readonly headline = input('Uh-oh! This chart is lost');
  readonly message = input("We'll steer you back to familiar weather waters.");
  readonly actionLabel = input('Take me home');
  readonly compact = input(false);
  readonly action = output<void>();

  readonly webglReady = signal(false);
  readonly webglFailed = signal(false);

  private renderer: OtterRenderer | null = null;
  private resizeObs: ResizeObserver | null = null;
  private rafId = 0;
  private state: OtterState | null = null;
  private vw = 320;
  private vh = 280;
  private dpr = 1;
  private k = 0.15;
  private ox = 0;
  private oy = 0;
  private eyeL: [number, number] = [0, 0];
  private eyeR: [number, number] = [0, 0];
  private headPos: [number, number] = [0, 0];

  private px = 160;
  private py = 120;
  private lastMove = -10;
  private simTime = 0;
  private acc = 0;
  private lastNow = 0;
  private nextBlink = 2.2;
  private blinkT = -10;
  private camUntil = -1;
  private pendingKick: OtterKick | null = null;
  private reducedMotion = false;

  private readonly onPointerMove = (e: PointerEvent) => {
    const rect = this.stageRef()?.nativeElement.getBoundingClientRect();
    if (!rect) return;
    this.px = e.clientX - rect.left;
    this.py = e.clientY - rect.top;
    this.lastMove = this.simTime;
  };

  private readonly onPointerLeave = () => {
    this.lastMove = this.simTime - 3.5;
  };

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = 0;
      this.resizeObs?.disconnect();
      window.removeEventListener('pointermove', this.onPointerMove);
      document.documentElement.removeEventListener('pointerleave', this.onPointerLeave);
      this.renderer?.dispose();
      this.renderer = null;
    });
  }

  ngAfterViewInit(): void {
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

    const canvas = this.canvasRef()?.nativeElement;
    const stage = this.stageRef()?.nativeElement;
    if (!canvas || !stage) {
      this.webglFailed.set(true);
      return;
    }

    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      gl = null;
    }

    if (!gl) {
      this.webglFailed.set(true);
      return;
    }

    try {
      this.renderer = new OtterRenderer(gl);
    } catch {
      this.webglFailed.set(true);
      return;
    }

    this.resizeObs = new ResizeObserver(() => this.measure());
    this.resizeObs.observe(stage);
    this.measure();

    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', this.onPointerLeave);

    this.renderer
      .loadAssets('/assets/otter')
      .then(() => {
        if (!this.renderer) return;
        this.state = newOtterState(this.vw * 0.5, this.vh * 0.42);
        this.webglReady.set(true);
        this.drawFrame(0);
        if (!this.reducedMotion) {
          this.lastNow = performance.now();
          this.rafId = requestAnimationFrame((now) => this.tick(now));
        }
      })
      .catch(() => {
        this.webglFailed.set(true);
      });
  }

  onActionClick(): void {
    this.pendingKick = { joy: 9, earL: 1.5, earR: -1.5 };
    this.camUntil = this.simTime + 1.4;
    this.blinkT = this.simTime + 0.5;
    this.action.emit();
  }

  private measure(): void {
    const stage = this.stageRef()?.nativeElement;
    const canvas = this.canvasRef()?.nativeElement;
    if (!stage || !canvas) return;
    const rect = stage.getBoundingClientRect();
    this.vw = Math.max(120, rect.width);
    this.vh = Math.max(120, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(this.vw * this.dpr);
    canvas.height = Math.round(this.vh * this.dpr);

    const visH = RIG.feetY - RIG.visTop;
    this.k = Math.min((0.9 * this.vh) / visH, (0.78 * this.vw) / RIG.size[0]);
    const feetCss = this.vh * 0.96;
    this.ox = this.vw / 2 - RIG.midX * this.k;
    this.oy = feetCss - RIG.feetY * this.k;

    const toCss = (p: readonly [number, number]): [number, number] => [
      this.ox + p[0] * this.k,
      this.oy + p[1] * this.k,
    ];
    this.eyeL = toCss(RIG.eyeL.c);
    this.eyeR = toCss(RIG.eyeR.c);
    this.headPos = toCss([RIG.midX, 400]);

    if (this.webglReady() && this.reducedMotion) {
      this.drawFrame(0);
    }
  }

  private tick(now: number): void {
    this.rafId = 0;
    if (!this.renderer || !this.state) return;

    if (!document.hidden) {
      const dt = Math.min(0.08, Math.max(0, (now - this.lastNow) / 1000));
      this.lastNow = now;
      this.acc += dt;
      while (this.acc >= DT) {
        this.acc -= DT;
        this.simTime += DT;
        const idle = this.simTime - this.lastMove > 4;
        let tx = this.px;
        let ty = this.py;
        let cam = this.simTime < this.camUntil ? 1 : 0;
        if (idle) {
          const ph = (this.simTime - this.lastMove - 4) % 7;
          if (ph < 2.6) {
            tx = this.vw * 0.5 + Math.sin(this.simTime * 0.7) * 32;
            ty = this.oy + 1780 * this.k * 0.5;
          } else {
            cam = 1;
          }
        }
        stepOtter(this.state, tx, ty, cam, this.vw, this.headPos, this.pendingKick);
        this.pendingKick = null;
      }

      if (this.simTime > this.nextBlink) {
        this.blinkT = this.simTime;
        this.nextBlink = this.simTime + 2.8 + Math.random() * 2.8;
      }
      this.drawFrame(blinkAt(this.simTime, this.blinkT));
    } else {
      this.lastNow = now;
    }

    this.rafId = requestAnimationFrame((n) => this.tick(n));
  }

  private drawFrame(blink: number): void {
    if (!this.renderer || !this.state) return;
    this.renderer.draw(
      this.vw,
      this.vh,
      this.k,
      this.ox,
      this.oy,
      this.dpr,
      this.state,
      blink,
      this.simTime,
      this.eyeL,
      this.eyeR,
      this.headPos,
      this.theme.isDark(),
    );
  }
}
