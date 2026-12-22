import { Component, DestroyRef, ElementRef, inject, input, signal, viewChild } from '@angular/core';

let logoSeq = 0;

@Component({
  selector: 'app-brand-logo',
  templateUrl: './brand-logo.html',
  styleUrl: './brand-logo.scss',
})
export class BrandLogo {
  private readonly destroyRef = inject(DestroyRef);
  private readonly wrapRef = viewChild<ElementRef<HTMLDivElement>>('wrap');
  private popTimer: ReturnType<typeof setTimeout> | null = null;

  readonly size = input<number>(52);
  readonly interactive = input(true);
  readonly mode = input<'idle' | 'loading'>('idle');

  readonly uid = `wn-logo-${++logoSeq}`;
  readonly popped = signal(false);
  readonly hovered = signal(false);
  readonly tiltX = signal(0);
  readonly tiltY = signal(0);

  // 8 evenly spaced glossy teardrop rays so 360° spin stays balanced at every angle
  readonly rayAngles = [0, 45, 90, 135, 180, 225, 270, 315];

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.popTimer) clearTimeout(this.popTimer);
    });
  }

  onPointerEnter(): void {
    if (!this.interactive()) return;
    this.hovered.set(true);
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.interactive() || event.pointerType === 'touch') return;
    const el = this.wrapRef()?.nativeElement;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    this.tiltY.set(Math.max(-16, Math.min(16, Math.round(nx * 32 * 10) / 10)));
    this.tiltX.set(Math.max(-16, Math.min(16, Math.round(-ny * 32 * 10) / 10)));
  }

  onPointerLeave(): void {
    this.hovered.set(false);
    this.tiltX.set(0);
    this.tiltY.set(0);
  }

  triggerPop(): void {
    if (!this.interactive()) return;
    if (this.popTimer) clearTimeout(this.popTimer);
    this.popped.set(false);
    // Force a clean animation restart on next paint frame
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => this.popped.set(true));
    } else {
      this.popped.set(true);
    }
    this.popTimer = setTimeout(() => {
      this.popped.set(false);
      this.popTimer = null;
    }, 640);
  }
}
