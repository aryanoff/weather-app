import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { LucideCheck, LucideChevronDown } from '@lucide/angular';

export type SelectVariant = 'chart' | 'appearance' | 'units' | 'location';

export interface SelectOption {
  value: string;
  label: string;
  /** Optional short badge shown next to the label (e.g. "°C", "km/h", "12h") */
  badge?: string;
  /** Optional color swatch dot (used in appearance theme selector) */
  swatch?: string;
  /** Optional subtle description shown under label */
  hint?: string;
}

let selectSeq = 0;

@Component({
  selector: 'app-fancy-select',
  imports: [LucideCheck, LucideChevronDown],
  templateUrl: './fancy-select.html',
  styleUrl: './fancy-select.scss',
})
export class FancySelect {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);

  readonly options = input.required<SelectOption[]>();
  readonly value = input<string>('');
  readonly placeholder = input<string>('Select');
  readonly ariaLabel = input<string>('Select option');
  readonly variant = input<SelectVariant>('units');
  readonly align = input<'left' | 'right'>('right');
  readonly valueChange = output<string>();

  readonly listboxId = `wn-select-${++selectSeq}`;
  readonly isOpen = signal(false);
  readonly activeIndex = signal(-1);

  readonly selectedOption = computed(
    () => this.options().find((opt) => opt.value === this.value()) ?? null,
  );

  constructor() {
    const onPointerDown = (event: PointerEvent) => {
      if (!this.isOpen()) return;
      const target = event.target as Node | null;
      if (target && !this.host.nativeElement.contains(target)) {
        this.close();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    this.destroyRef.onDestroy(() => {
      document.removeEventListener('pointerdown', onPointerDown);
    });
  }

  toggle(): void {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  open(): void {
    const idx = this.options().findIndex((opt) => opt.value === this.value());
    this.activeIndex.set(idx >= 0 ? idx : 0);
    this.isOpen.set(true);
  }

  close(): void {
    this.isOpen.set(false);
    this.activeIndex.set(-1);
  }

  select(option: SelectOption): void {
    this.valueChange.emit(option.value);
    this.close();
  }

  onKeydown(event: KeyboardEvent): void {
    const opts = this.options();
    if (!opts.length) return;

    if (!this.isOpen()) {
      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Enter' ||
        event.key === ' '
      ) {
        event.preventDefault();
        this.open();
      }
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.activeIndex.set((this.activeIndex() + 1) % opts.length);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.activeIndex.set((this.activeIndex() - 1 + opts.length) % opts.length);
        break;
      case 'Home':
        event.preventDefault();
        this.activeIndex.set(0);
        break;
      case 'End':
        event.preventDefault();
        this.activeIndex.set(opts.length - 1);
        break;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const chosen = opts[this.activeIndex()];
        if (chosen) this.select(chosen);
        break;
      }
      case 'Escape':
      case 'Tab':
        this.close();
        break;
    }
  }
}
