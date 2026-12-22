import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FancySelect } from './fancy-select';

describe('FancySelect', () => {
  let fixture: ComponentFixture<FancySelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FancySelect],
    }).compileComponents();

    fixture = TestBed.createComponent(FancySelect);
    fixture.componentRef.setInput('options', [
      { value: 'light', label: 'Light', swatch: '#ffd54f' },
      { value: 'dark', label: 'Dark', swatch: '#4338ca' },
      { value: 'system', label: 'Follow system', swatch: '#64748b' },
    ]);
    fixture.componentRef.setInput('value', 'light');
    fixture.componentRef.setInput('variant', 'appearance');
    fixture.componentRef.setInput('ariaLabel', 'Color theme');
    fixture.detectChanges();
  });

  it('opens listbox on click, shows options, and emits selected value', () => {
    const el = fixture.nativeElement as HTMLElement;
    let selected = '';
    fixture.componentInstance.valueChange.subscribe((v) => (selected = v));

    const trigger = el.querySelector('.fs-trigger') as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const options = el.querySelectorAll('.fs-option');
    expect(options.length).toBe(3);

    (options[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(selected).toBe('dark');
    expect(el.querySelector('.fs-menu')).toBeNull();
  });

  it('supports keyboard ArrowDown and Enter selection', () => {
    const el = fixture.nativeElement as HTMLElement;
    let selected = '';
    fixture.componentInstance.valueChange.subscribe((v) => (selected = v));

    const root = el.querySelector('.fs-root') as HTMLElement;
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();
    expect(el.querySelector('.fs-menu')).toBeTruthy();

    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(selected).toBe('dark');
  });
});
