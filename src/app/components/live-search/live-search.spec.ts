import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GEOCODING_API_URL } from '../../constants/weather-api';
import { Location } from '../../services/location';
import { LiveSearch } from './live-search';
import { vi } from 'vitest';

describe('LiveSearch', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [LiveSearch],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });
  it('selects the highlighted city and updates shared location', () => {
    const fixture = TestBed.createComponent(LiveSearch);
    const component = fixture.componentInstance;
    component.searchControl.setValue('London');
    component.expandSearch();
    component.suggestions.set([
      { name: 'London', country: 'United Kingdom', latitude: 51.5, longitude: -0.12 },
    ]);
    component.handleSearchKeys(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    component.submitSearch();
    expect(TestBed.inject(Location).selectedLocation().name).toBe('London');
    expect(component.showSearch()).toBe(false);
    TestBed.inject(HttpTestingController).expectNone(GEOCODING_API_URL);
  });

  it('debounces searches and cancels results belonging to an older query', async () => {
    vi.useFakeTimers();
    try {
      const fixture = TestBed.createComponent(LiveSearch);
      const component = fixture.componentInstance;
      const http = TestBed.inject(HttpTestingController);
      component.searchControl.setValue('London');
      await vi.advanceTimersByTimeAsync(400);
      const first = http.expectOne(
        (request) => request.url === GEOCODING_API_URL && request.params.get('name') === 'London',
      );
      component.searchControl.setValue('Delhi');
      expect(first.cancelled).toBe(true);
      await vi.advanceTimersByTimeAsync(400);
      http
        .expectOne(
          (request) => request.url === GEOCODING_API_URL && request.params.get('name') === 'Delhi',
        )
        .flush({ results: [{ id: 1, name: 'Delhi', latitude: 28.6, longitude: 77.2 }] });
      expect(component.suggestions()[0].name).toBe('Delhi');
    } finally {
      vi.useRealTimers();
    }
  });

  it('expands into the search field and renders a real map preview before each result', () => {
    const fixture = TestBed.createComponent(LiveSearch);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('.search-box') as HTMLElement;
    expect(form.classList.contains('expanded')).toBe(false);
    (fixture.nativeElement.querySelector('.search-trigger') as HTMLButtonElement).click();
    component.searchControl.setValue('London');
    component.isSearching.set(false);
    component.hasSearched.set(true);
    component.suggestions.set([{ name: 'London', latitude: 51.5, longitude: -0.12 }]);
    fixture.detectChanges();
    expect(form.classList.contains('expanded')).toBe(true);
    expect(fixture.nativeElement.querySelector('.match-bud')?.textContent).toContain('1 match');
    expect(fixture.nativeElement.querySelector('app-mini-map img')?.src).toContain(
      'server.arcgisonline.com',
    );
  });
});
