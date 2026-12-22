import { HttpClient, HttpParams } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap, tap, timeout } from 'rxjs';
import { AIR_QUALITY_API_URL } from '../constants/weather-api';
import { AirQualityResponse } from '../models/weather.models';
import { Location } from './location';

@Injectable({ providedIn: 'root' })
export class AirQuality {
  private readonly http = inject(HttpClient);
  private readonly location = inject(Location);
  private readonly cache = new Map<string, { data: AirQualityResponse; time: number }>();
  private readonly revision = signal(0);
  private readonly key = computed(
    () =>
      this.location.selectedLocation().latitude + ',' + this.location.selectedLocation().longitude,
  );
  private readonly state = signal<{
    key: string;
    data: AirQualityResponse | null;
    loading: boolean;
    error: string | null;
  }>({ key: '', data: null, loading: true, error: null });
  readonly response = computed(() => (this.state().key === this.key() ? this.state().data : null));
  readonly current = computed(() => this.response()?.current ?? null);
  readonly isLoading = computed(() => this.state().key !== this.key() || this.state().loading);
  readonly error = computed(() => (this.state().key === this.key() ? this.state().error : null));

  constructor() {
    const interval = setInterval(
      () => {
        if (
          !document.hidden &&
          navigator.onLine &&
          !this.isLoading() &&
          Date.now() - (this.cache.get(this.key())?.time ?? 0) >= 3600000
        )
          this.revision.update((value) => value + 1);
      },
      60 * 60 * 1000,
    );
    inject(DestroyRef).onDestroy(() => clearInterval(interval));
    const request = computed(() => ({
      key: this.key(),
      location: this.location.selectedLocation(),
      version: this.revision(),
    }));
    toObservable(request)
      .pipe(
        switchMap(({ key, location }) => {
          const cached = this.cache.get(key);
          if (cached && Date.now() - cached.time < 3600000) {
            this.state.set({ key, data: cached.data, loading: false, error: null });
            return of(null);
          }
          this.state.set({ key, data: cached?.data ?? null, loading: true, error: null });
          const params = new HttpParams()
            .set('latitude', location.latitude)
            .set('longitude', location.longitude)
            .set('timezone', 'auto')
            .set(
              'current',
              'us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,dust,uv_index',
            );
          return this.http.get<AirQualityResponse>(AIR_QUALITY_API_URL, { params }).pipe(
            timeout(15000),
            tap((data) => {
              this.cache.delete(key);
              this.cache.set(key, { data, time: Date.now() });
              if (this.cache.size > 20) {
                const oldest = this.cache.keys().next().value;
                if (oldest) this.cache.delete(oldest);
              }
              this.state.set({ key, data, loading: false, error: null });
            }),
            catchError(() => {
              this.state.set({
                key,
                data: cached?.data ?? null,
                loading: false,
                error: 'Air quality is currently unavailable.',
              });
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe();
  }
  refresh(): void {
    if (this.isLoading()) return;
    this.cache.delete(this.key());
    this.revision.update((v) => v + 1);
  }
}
