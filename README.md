# Weather Now

Weather Now is an Angular 22 weather dashboard for exploring current conditions, extended forecasts, city comparisons, air quality and local sunrise and sunset times.

## Features

- Current conditions and a 16-day forecast with 384 hourly forecast entries when available.
- Worldwide autocomplete with interactive expanding search, satellite location thumbnails and optional browser geolocation.
- Current weather illustrations with day/night variants and an animated, keyboard-accessible forecast strip.
- Six primary highlights and additional weather details.
- Interactive Chart.js weather trends (temperature, feels like, precipitation probability, humidity, wind, UV and pressure).
- Saved cities, favourites, ordering and compact batched preview requests.
- Local solar and lunar information and US/European AQI.
- Interactive glass-style light/dark switch, system theme, measurement units, clock settings, refresh intervals and reduced motion.
- Angular service worker and installable web app manifest for production.
- Responsive sidebar and mobile bottom navigation.

## Technology

Angular 22 standalone components, Signals, RxJS, HttpClient, TypeScript, SCSS, Chart.js, GSAP and `@lucide/angular`. Open-Meteo provides forecasting, geocoding and atmospheric composition data.

## Getting started on Windows

Use a PowerShell terminal in the project directory.

```powershell
npm ci
npm start
```

Open http://localhost:4200. If the development server is already running, keep using the existing URL.

```powershell
npm run build
npm test -- --watch=false
npm list --depth=0
```

The production browser files are generated in `dist/weather-now/browser`.

To exercise the production service worker locally on a separate port:

```powershell
npm start -- --configuration production --port 4300
```

Open http://localhost:4300. Service workers require HTTPS or localhost. After the first successful online load, the app shell can be served offline and the most recent saved-city forecast can be restored. The dashboard labels previously downloaded weather with its update time.

## Architecture

```text
src/app/
  components/      Reusable navigation, search, forecast, chart and weather widgets
  constants/       Forecast endpoints, requested variables and default location
  models/          Typed API and user preference models
  pages/           Dashboard, forecast, statistics, locations, air quality, settings
  services/        Shared weather, location, air quality, saved city and theme state
  utils/           WMO codes, conversion and date/time formatting
public/            App icons and PWA manifest
ngsw-config.json   Angular service worker configuration
netlify.toml       Build and SPA routing configuration
```

### Data flow

1. The Location service restores the saved city, or uses Kanpur on first launch.
2. The Weather service observes the selected location and requests Open-Meteo through HttpClient.
3. RxJS cancels obsolete requests when the city changes. Concurrent identical requests reuse an observable. Recent forecast responses use a 15-minute cache.
4. Angular Signals and computed values expose typed current, hourly and daily data to every component.
5. Air quality and saved-city previews have independent requests and cache policies. Errors in either widget do not prevent the main forecast from working.
6. Unit conversion happens from canonical API values (Celsius, km/h and millimetres). Time labels use API wall-clock strings and selected-location timezones.

### Routes

| Route        | Page                                       |
| ------------ | ------------------------------------------ |
| /            | Dashboard                                  |
| /forecast    | 7-day and 16-day forecast                  |
| /statistics  | Interactive charts and detailed highlights |
| /locations   | Saved cities and favourites                |
| /air-quality | AQI and pollutant readings                 |
| /settings    | User preferences                           |

## Weather sources

- [Open-Meteo forecast API](https://open-meteo.com/en/docs) — current weather, hourly/daily forecasts, solar and lunar fields.
- [Open-Meteo geocoding API](https://open-meteo.com/en/docs/geocoding-api) — city and administrative-area search.
- [Open-Meteo air quality API](https://open-meteo.com/en/docs/air-quality-api) — atmospheric composition forecasts from CAMS and US/EU indices.
- [NASA GIBS](https://nasa-gibs.github.io/gibs-api-docs/) — Blue Marble satellite imagery for public city search thumbnails, provided by NASA's Earth Science Data and Information System (ESDIS).
- [Terms and non-commercial use](https://open-meteo.com/en/terms).

The application uses the non-commercial API for educational purposes, with visible attribution. The free service has usage limits and availability conditions. Weather data are model-based forecasts and insights, not official severe-weather alerts. Missing values are displayed as unavailable. GPS requests occur only after selecting the location button, with no persistent precise-location record.

## Deployment

Netlify configuration is ready in `netlify.toml`. Use the repository as the base directory, the build command `npm run build`, and publish directory `dist/weather-now/browser`. The 200 rewrite returns the SPA entry point for direct navigation to Angular routes.

An external production deployment has not been published. Verify HTTPS, direct routes, browser installation and live API access on the chosen host when publishing.

## Future improvements

City-specific licensed photographs, interactive maps, historical-observation analytics, voice search, multilingual UI and exported weather summaries are optional extensions after the dashboard's primary functionality.
