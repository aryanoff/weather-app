import { Routes } from '@angular/router';
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
    pathMatch: 'full',
  },
  {
    path: 'forecast',
    loadComponent: () => import('./pages/forecast/forecast').then((m) => m.ForecastPage),
    title: 'Forecast | Weather Now',
  },
  {
    path: 'statistics',
    loadComponent: () => import('./pages/statistics/statistics').then((m) => m.StatisticsPage),
    title: 'Statistics | Weather Now',
  },
  {
    path: 'locations',
    loadComponent: () => import('./pages/locations/locations').then((m) => m.LocationsPage),
    title: 'Locations | Weather Now',
  },
  {
    path: 'air-quality',
    loadComponent: () => import('./pages/air-quality/air-quality').then((m) => m.AirQualityPage),
    title: 'Air Quality | Weather Now',
  },
  {
    path: 'settings',
    loadComponent: () => import('./pages/settings/settings').then((m) => m.SettingsPage),
    title: 'Settings | Weather Now',
  },
  {
    path: 'not-found',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFoundPage),
    title: 'Not Found | Weather Now',
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFoundPage),
    title: 'Not Found | Weather Now',
  },
];
