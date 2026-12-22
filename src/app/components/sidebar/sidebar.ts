import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideCalendarDays,
  LucideChartColumn,
  LucideLayoutDashboard,
  LucideMapPin,
  LucideSettings,
  LucideWind,
} from '@lucide/angular';
import { filter } from 'rxjs';
import { BrandLogo } from '../brand-logo/brand-logo';

export type SidebarIcon = 'dashboard' | 'statistics' | 'locations' | 'forecast' | 'air' | 'settings';

export interface NavItem {
  path: string;
  label: string;
  icon: SidebarIcon;
  exact?: boolean;
}

@Component({
  selector: 'app-sidebar',
  imports: [
    BrandLogo,
    RouterLink,
    RouterLinkActive,
    LucideLayoutDashboard,
    LucideChartColumn,
    LucideMapPin,
    LucideCalendarDays,
    LucideWind,
    LucideSettings,
  ],
  styleUrl: './sidebar.scss',
  templateUrl: './sidebar.html',
})
export class Sidebar {
  private readonly router = inject(Router);

  readonly navItems: NavItem[] = [
    { path: '/', label: 'Dashboard', icon: 'dashboard', exact: true },
    { path: '/statistics', label: 'Statistics', icon: 'statistics' },
    { path: '/locations', label: 'Locations', icon: 'locations' },
    { path: '/forecast', label: 'Forecast', icon: 'forecast' },
    { path: '/air-quality', label: 'Air Quality', icon: 'air' },
    { path: '/settings', label: 'Settings', icon: 'settings' },
  ];

  readonly currentUrl = signal(this.normalizeUrl(this.router.url));
  readonly hoveredIndex = signal<number | null>(null);

  readonly activeIndex = computed(() => {
    const url = this.currentUrl();
    const idx = this.navItems.findIndex((item) =>
      item.exact ? url === item.path : url === item.path || url.startsWith(item.path + '/'),
    );
    return idx;
  });

  readonly showIndicator = computed(() => this.activeIndex() >= 0);

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.currentUrl.set(this.normalizeUrl(event.urlAfterRedirects || event.url));
      });
  }

  private normalizeUrl(url: string): string {
    return (url.split('?')[0].split('#')[0] || '/').replace(/\/+$/, '') || '/';
  }
}
