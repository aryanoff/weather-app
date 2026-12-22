import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideArrowUpRight,
  LucideCalendarDays,
  LucideChartColumn,
  LucideDownload,
  LucideLayoutDashboard,
  LucideMapPin,
  LucideMoreHorizontal,
  LucideSettings,
  LucideWind,
  LucideX,
} from '@lucide/angular';
import { Capacitor } from '@capacitor/core';
import { filter } from 'rxjs';
import { BrandLogo } from '../brand-logo/brand-logo';

export type SidebarIcon = 'dashboard' | 'statistics' | 'locations' | 'forecast' | 'air' | 'settings';

export interface NavItem {
  path: string;
  label: string;
  shortLabel: string;
  icon: SidebarIcon;
  exact?: boolean;
}

@Component({
  selector: 'app-sidebar',
  imports: [
    BrandLogo,
    RouterLink,
    RouterLinkActive,
    LucideArrowUpRight,
    LucideCalendarDays,
    LucideChartColumn,
    LucideDownload,
    LucideLayoutDashboard,
    LucideMapPin,
    LucideMoreHorizontal,
    LucideSettings,
    LucideWind,
    LucideX,
  ],
  styleUrl: './sidebar.scss',
  templateUrl: './sidebar.html',
})
export class Sidebar {
  private readonly router = inject(Router);
  readonly isNative = Capacitor.isNativePlatform();

  // Desktop vertical rail — all 6 routes
  readonly navItems: NavItem[] = [
    { path: '/', label: 'Dashboard', shortLabel: 'Home', icon: 'dashboard', exact: true },
    { path: '/statistics', label: 'Statistics', shortLabel: 'Stats', icon: 'statistics' },
    { path: '/locations', label: 'Locations', shortLabel: 'Cities', icon: 'locations' },
    { path: '/forecast', label: 'Forecast', shortLabel: 'Forecast', icon: 'forecast' },
    { path: '/air-quality', label: 'Air Quality', shortLabel: 'Air', icon: 'air' },
    { path: '/settings', label: 'Settings', shortLabel: 'Settings', icon: 'settings' },
  ];

  // Mobile native bottom tab bar — 4 spacious labeled destinations + More sheet (never cramped!)
  readonly mobilePrimaryItems: NavItem[] = [
    { path: '/', label: 'Home', shortLabel: 'Home', icon: 'dashboard', exact: true },
    { path: '/forecast', label: 'Forecast', shortLabel: 'Forecast', icon: 'forecast' },
    { path: '/locations', label: 'Locations', shortLabel: 'Cities', icon: 'locations' },
    { path: '/air-quality', label: 'Air Quality', shortLabel: 'Air', icon: 'air' },
  ];

  readonly mobileMoreItems: (NavItem & { hint: string })[] = [
    { path: '/statistics', label: 'Statistics & Trends', shortLabel: 'Stats', icon: 'statistics', hint: 'Hourly charts & weather details' },
    { path: '/settings', label: 'Settings', shortLabel: 'Settings', icon: 'settings', hint: 'Theme, units, refresh & motion' },
  ];

  readonly currentUrl = signal(this.normalizeUrl(this.router.url));
  readonly hoveredIndex = signal<number | null>(null);
  readonly moreOpen = signal(false);

  readonly activeIndex = computed(() => {
    const url = this.currentUrl();
    return this.navItems.findIndex((item) =>
      item.exact ? url === item.path : url === item.path || url.startsWith(item.path + '/'),
    );
  });

  readonly showIndicator = computed(() => this.activeIndex() >= 0);

  readonly isMoreRouteActive = computed(() => {
    const url = this.currentUrl();
    return this.mobileMoreItems.some(
      (item) => url === item.path || url.startsWith(item.path + '/'),
    );
  });

  readonly mobileActiveIndex = computed(() => {
    if (this.moreOpen()) return 4;
    const url = this.currentUrl();
    const idx = this.mobilePrimaryItems.findIndex((item) =>
      item.exact ? url === item.path : url === item.path || url.startsWith(item.path + '/'),
    );
    if (idx >= 0) return idx;
    return this.isMoreRouteActive() ? 4 : -1;
  });

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.currentUrl.set(this.normalizeUrl(event.urlAfterRedirects || event.url));
        this.moreOpen.set(false);
      });
  }

  toggleMore(): void {
    this.moreOpen.update((v) => !v);
  }

  closeMore(): void {
    this.moreOpen.set(false);
  }

  private normalizeUrl(url: string): string {
    return (url.split('?')[0].split('#')[0] || '/').replace(/\/+$/, '') || '/';
  }
}
