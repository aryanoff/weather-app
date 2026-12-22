# Weather Now

Weather Now is an Angular 22 weather dashboard for exploring current conditions, extended forecasts, city comparisons, air quality, and local sunrise and sunset times.

## Features

- **Live Current Weather & Liquid Glass Hero** with cursor-tracking specular sheen, chromatic rim, subtle 3D tilt, and animated 3-day forecast strip.
- **16-Day Forecast & Interactive Date Pagination** featuring a dual-spring viscous mercury date pill, 7-day / 16-day outlook, and daily temperature range bars.
- **Worldwide Live Search** with expanding capsule UI, autocomplete, keyboard navigation, and Esri World Imagery satellite thumbnails.
- **Interactive City Management** including **Drag-to-Folder** city saving (`<app-save-city-folder>`), drag-to-reorder saved city cards, **Pin to top** thumbtack animation with FLIP glide, and **Star & rolling count** pill (device-local favourites).
- **Interactive Notifications & Sharing**: **Mark all read** envelope animation (`<app-notification-center>`) driven by real forecast insights, and **Send to someone** paper-plane share card (`<app-share-forecast>`) with Web Share API, clipboard copy, WhatsApp, and Email.
- **Animated Brand Logo & Splash Loader**: layered glossy SVG sun, cloud, orbital glint ring, and staggered raindrops in the sidebar and startup loader.
- **Compass Otter 404 & Missing Data Fallback**: native WebGL2 rig (`<app-compass-otter>`) with static image fallback when WebGL2 is unavailable.
- **Custom Section-Themed Dropdowns**: accessible keyboard-driven `<app-fancy-select>` replacing native `<select>` across charts and settings.
- **Interactive Chart.js Trends**, **Sun & Moon Tracker**, **US/EU Air Quality Gauge**, **Theme Switch** (optical-glass Light/Dark + system theme), measurement units, clock format, refresh intervals, and reduced-motion support.
- **PWA Ready**: Angular service worker (`ngsw-config.json`) and installable web app manifest.

## Technology

Angular 22 standalone components, Signals, RxJS, HttpClient, TypeScript, SCSS, Chart.js, GSAP, `@lucide/angular`, and Vitest. Open-Meteo provides forecasting, geocoding, and air quality data.

## Getting started on Windows

Use a PowerShell terminal in the project directory.

```powershell
npm ci
npm start
```

Open `http://localhost:4200`.

```powershell
npm run build
npm test -- --watch=false
```

Production output is generated in `dist/weather-now/browser`.

## Architecture

```text
src/app/
  components/      Reusable UI, animated micro-interactions, search, charts, widgets
  constants/       Open-Meteo endpoints, requested fields, default location
  models/          Strict TypeScript API & preference interfaces
  pages/           Dashboard, forecast, statistics, locations, air quality, settings, not-found
  services/        Weather, location, air quality, saved cities, city drag, theme, storage
  utils/           WMO weather codes, unit conversions, date/time formatting
public/            App icons, otter WebGL assets, SVG favicon, PWA manifest
ngsw-config.json   Angular service worker configuration
vercel.json        Vercel build, cache headers, and SPA routing configuration
netlify.toml       Netlify build and SPA routing configuration
```

### Routes

| Route        | Page                                       |
| ------------ | ------------------------------------------ |
| `/`          | Dashboard                                  |
| `/forecast`  | 7-day and 16-day forecast                  |
| `/statistics`| Interactive charts and detailed highlights |
| `/locations` | Saved cities, pin, drag-to-save & favourites |
| `/air-quality`| AQI and pollutant readings                |
| `/settings`  | Theme, units, default city & preferences   |
| `/not-found` (`**`) | Compass Otter 404 fallback          |

## Weather & map sources

- [Open-Meteo forecast API](https://open-meteo.com/en/docs) — current weather, hourly/daily forecasts, solar and lunar fields.
- [Open-Meteo geocoding API](https://open-meteo.com/en/docs/geocoding-api) — worldwide city search.
- [Open-Meteo air quality API](https://open-meteo.com/en/docs/air-quality-api) — US/European AQI and atmospheric composition forecasts.
- [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) — satellite map thumbnails in city search suggestions.
- [Open-Meteo terms](https://open-meteo.com/en/terms) — non-commercial learning project with visible attribution.

> Note: Favourite star counts reflect locations saved locally on the user's device. Connecting a backend database (such as Supabase or Firebase) is needed for global multi-user favourite counts.

## Deployment

### Vercel
`vercel.json` configures `npm run build`, output directory `dist/weather-now/browser`, SPA rewrites to `/index.html`, and no-cache headers for `index.html`, `ngsw.json`, and `ngsw-worker.js`.

### Netlify
`netlify.toml` configures `npm run build`, publish directory `dist/weather-now/browser`, and SPA 200 redirects.
