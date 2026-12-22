import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Sidebar } from './sidebar';

describe('Sidebar', () => {
  let fixture: ComponentFixture<Sidebar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Sidebar],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Sidebar);
    fixture.detectChanges();
  });

  it('renders all 6 nav routes with sliding active indicator and tooltips', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.navigation a').length).toBe(6);
    expect(el.querySelector('.active-pill')).toBeTruthy();
    expect(el.querySelectorAll('.nav-tooltip').length).toBe(6);
    expect(fixture.componentInstance.activeIndex()).toBe(0);
  });
});
