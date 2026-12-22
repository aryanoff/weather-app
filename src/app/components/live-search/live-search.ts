import { Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideSearch, LucideX } from '@lucide/angular';
import { catchError, debounceTime, distinctUntilChanged, filter, map, of, share, switchMap, takeUntil, tap } from 'rxjs';
import { WeatherLocation } from '../../models/weather.models';
import { Location } from '../../services/location';
import { CityDrag } from '../../services/city-drag';
import { SoundService } from '../../services/sound';
import { MiniMap } from '../mini-map/mini-map';

interface SearchResult {
  locations: WeatherLocation[];
  searched: boolean;
  error: string | null;
}

@Component({
  selector: 'app-live-search',
  imports: [ReactiveFormsModule, LucideSearch, LucideX, MiniMap],
  host: { '(document:click)': 'closeOnOutsideClick($event)' },
  templateUrl: './live-search.html',
  styleUrl: './live-search.scss',
})
export class LiveSearch {
  private readonly locations = inject(Location);
  private readonly cityDrag = inject(CityDrag);
  private readonly sound = inject(SoundService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchBox = viewChild<ElementRef<HTMLFormElement>>('searchBox');
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private confirmedTimer: ReturnType<typeof setTimeout> | null = null;
  private leavingTimer: ReturnType<typeof setTimeout> | null = null;
  private focusTimer: ReturnType<typeof setTimeout> | null = null;

  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly showSearch = signal(false);
  readonly searchConfirmed = signal<string | null>(null);
  readonly confirmLeaving = signal(false);
  readonly suggestions = signal<WeatherLocation[]>([]);
  readonly isSearching = signal(false);
  readonly hasSearched = signal(false);
  readonly searchError = signal<string | null>(null);
  readonly activeIndex = signal(-1);

  readonly activeOptionId = computed(() =>
    this.showSearch() && this.activeIndex() >= 0 ? `city-suggestion-${this.activeIndex()}` : null,
  );

  readonly matchBudLabel = computed(() => {
    if (!this.showSearch()) return null;
    if (this.isSearching()) return 'Searching...';
    if (this.searchError()) return null;
    const count = this.suggestions().length;
    if (count > 0) return count === 1 ? '1 match' : `${count} matches`;
    if (this.hasSearched()) return '0 matches';
    return null;
  });

  constructor() {
    const queries = this.searchControl.valueChanges.pipe(
      map((value) => value.trim()),
      distinctUntilChanged(),
      share(),
    );

    queries
      .pipe(
        tap((query) => {
          this.suggestions.set([]);
          this.activeIndex.set(-1);
          this.hasSearched.set(false);
          this.searchError.set(null);
          this.isSearching.set(query.length >= 3);
        }),
        debounceTime(400),
        switchMap((query) => {
          if (query.length < 3) {
            return of<SearchResult>({ locations: [], searched: false, error: null });
          }

          return this.locations.searchCities(query).pipe(
            takeUntil(queries.pipe(filter((next) => next !== query))),
            map((locations): SearchResult => ({ locations, searched: true, error: null })),
            catchError((error: unknown) =>
              of<SearchResult>({ locations: [], searched: true, error: this.describeSearchError(error) }),
            ),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ locations, searched, error }) => {
        this.suggestions.set(locations);
        this.hasSearched.set(searched);
        this.searchError.set(error);
        this.isSearching.set(false);
      });

    this.destroyRef.onDestroy(() => {
      if (this.confirmedTimer) clearTimeout(this.confirmedTimer);
      if (this.leavingTimer) clearTimeout(this.leavingTimer);
      if (this.focusTimer) clearTimeout(this.focusTimer);
    });
  }

  expandSearch(): void {
    this.clearConfirmTimers();
    this.searchConfirmed.set(null);
    this.confirmLeaving.set(false);
    this.showSearch.set(true);
    if (this.focusTimer) clearTimeout(this.focusTimer);
    this.focusTimer = setTimeout(() => {
      this.searchInput()?.nativeElement.focus();
      this.focusTimer = null;
    }, 60);
  }

  submitSearch(event?: Event): void {
    event?.preventDefault();
    if (!this.showSearch()) {
      this.expandSearch();
      return;
    }

    const city = this.suggestions()[Math.max(0, this.activeIndex())];
    if (city) {
      this.selectCity(city);
    } else {
      this.searchInput()?.nativeElement.focus();
    }
  }

  selectCity(city: WeatherLocation): void {
    this.sound.click('search');
    this.locations.selectLocation(city);
    this.searchControl.setValue('');
    this.suggestions.set([]);
    this.hasSearched.set(false);
    this.searchError.set(null);
    this.isSearching.set(false);
    this.closeSearch();

    this.clearConfirmTimers();
    this.confirmLeaving.set(false);
    this.searchConfirmed.set(city.name);

    this.leavingTimer = setTimeout(() => {
      this.confirmLeaving.set(true);
      this.leavingTimer = null;
    }, 1450);

    this.confirmedTimer = setTimeout(() => {
      this.searchConfirmed.set(null);
      this.confirmLeaving.set(false);
      this.confirmedTimer = null;
    }, 1820);
  }

  private clearConfirmTimers(): void {
    if (this.confirmedTimer) {
      clearTimeout(this.confirmedTimer);
      this.confirmedTimer = null;
    }
    if (this.leavingTimer) {
      clearTimeout(this.leavingTimer);
      this.leavingTimer = null;
    }
  }

  locationMeta(city: WeatherLocation): string {
    return [city.admin1, city.country].filter(Boolean).join(', ');
  }

  clearSearch(): void {
    this.searchControl.setValue('');
    this.showSearch.set(true);
    this.searchInput()?.nativeElement.focus();
  }

  handleSearchKeys(event: KeyboardEvent): void {
    const count = this.suggestions().length;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeSearch();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.showSearch.set(true);
      if (count > 0) {
        const current = this.activeIndex();
        const next = event.key === 'ArrowDown'
          ? (current + 1) % count
          : current <= 0 ? count - 1 : current - 1;
        this.activeIndex.set(next);
        this.searchBox()?.nativeElement.querySelector(`#city-suggestion-${next}`)?.scrollIntoView?.({ block: 'nearest' });
      }
    }
  }

  closeOnOutsideClick(event: MouseEvent): void {
    const form = this.searchBox()?.nativeElement;
    if (form && event.target instanceof Node && !form.contains(event.target)) {
      this.closeSearch();
    }
  }

  handleSearchFocusOut(event: FocusEvent): void {
    const form = this.searchBox()?.nativeElement;
    if (form && event.relatedTarget instanceof Node && !form.contains(event.relatedTarget)) {
      this.closeSearch();
    }
  }

  onSuggestionDragStart(event: DragEvent, city: WeatherLocation): void {
    this.cityDrag.start(city);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'copy';
      event.dataTransfer.setData('application/x-weather-city', JSON.stringify(city));
    }
  }

  onSuggestionDragEnd(): void {
    this.cityDrag.end();
  }

  closeSearch(): void {
    this.showSearch.set(false);
    this.activeIndex.set(-1);
  }

  private describeSearchError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 429) return 'Too many searches. Please try again shortly.';
      if (error.status === 0) return 'City search could not connect. Check your internet connection.';
    }
    return 'City search is temporarily unavailable. Try again.';
  }
}
