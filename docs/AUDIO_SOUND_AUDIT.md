# Weather Now — Audio & Sound Audit (Revised: Single-Asset Architecture)

> **Status (2026-12-22 — Implemented on Android Capacitor 9):** Single-asset `android/app/src/main/res/raw/notification.ogg` (`6,952 B`, Vorbis mono 48 kHz, `0.48s`), `MainActivity.java` (all 6 channels verified on `LAVA LT4901`), minimal Java `SystemSoundPlugin.java`, and `src/app/services/sound.ts` (`SoundService`) are now implemented. No custom UI audio files were added; Vercel web remains silent and fully guarded via `Capacitor.isNativePlatform()`. Audible speaker playback verification remains a manual tablet QA step — see [ANDROID_QA_REPORT.md](ANDROID_QA_REPORT.md).
> **Date:** 2026-12-22 (Updated post-implementation)
> **Project:** Weather Now (`Angular 22.3.x`, Capacitor `9.2.0`, standalone components, Signals, RxJS, HttpClient, Chart.js, GSAP, `@lucide/angular`, Vitest, Vercel PWA + Android APK).

---

## 1. Final Architectural Decision Summary

This audit supersedes the earlier 29-file custom audio inventory with a lean, native-first Android audio architecture:

1. **ONE custom notification sound asset only:** **`notification.ogg`**
   - Native Android location: **`android/app/src/main/res/raw/notification.ogg`**
   - Optional web/foreground copy (only if in-app foreground alert playback is desired on Vercel/WebView): **`public/assets/audio/notification.ogg`**
   - Shared across **all six** Android notification categories (rain, UV, forecast insights, daily digest, thunderstorm alerts, and future severe weather warnings), while each channel retains its own importance, vibration pattern, and user controls.
2. **NO custom UI audio files:** Zero custom `.ogg` files for button clicks, theme switching, navigation, refreshing, search interactions, toggles, launch chimes, or ambient weather loops.
3. **Native Android system UI sounds via `AudioManager.playSoundEffect()`:** A minimal Capacitor-native bridge triggers standard Android system click effects on **selected meaningful actions only**, respecting the device's system Touch Sounds setting, ringer mode, and DND.
4. **Full Vercel compatibility:** All native Android sound calls are guarded by `Capacitor.isNativePlatform()` so the Vercel web app remains completely functional and unchanged (no-op on web).

---

## 2. Phase 1 — Verified Existing Codebase Findings

A full case-insensitive scan of `src/` and `public/` confirmed:

- **Existing audio playback:** **`0` implementations.** No `<audio>`, `new Audio()`, `AudioContext`, oscillator SFX, `.mp3`/`.wav`/`.ogg`/`.m4a` assets, or third-party audio packages exist (`package.json`).
- **Existing haptics:** **`0` calls to `navigator.vibrate`.**
- **Existing Capacitor / Android shell:** **None yet.** No `@capacitor/*` dependencies, `capacitor.config.*`, or `android/` directory exist.
- **Existing notification preference:**
  - `WeatherPreferences.notifications?: boolean` in `src/app/models/weather.models.ts` (line 141).
  - `Weather.notifications` computed signal defaulting to `true` in `src/app/services/weather.ts` (line 100), persisted in `localStorage['weather-units']` (lines 58, 455–457).
  - Settings checkbox **"Forecast insights"** in `src/app/pages/settings/settings.html` (lines 108–114).
  - **Note:** Currently controls **in-app** `NotificationCenter` insight computation only — no OS notifications or audio play today.
- **Existing asset configuration (`angular.json`, lines 25–29):** Static assets are served from **`public/`** (not `src/assets/`), e.g., `public/assets/otter/`.
- **Existing motion & visibility guards:**
  - `App.online` signal in `src/app/app.ts` (lines 17–26) and `.offline-banner` in `src/app/app.html` (lines 7–11).
  - `animations` / `reducedMotion` preferences in `src/app/services/weather.ts` (lines 98–99) toggling `body.reduce-motion` in `src/app/app.ts` (lines 28–33).
  - `document.hidden` visibility checks in `weather.ts`, `air-quality.ts`, `saved-cities.ts`, `current-weather.ts`, `other-cities.ts`, `sun-tracker.ts`, and `compass-otter.ts`.
- **Existing weather provider (`src/app/constants/weather-api.ts`):** Open-Meteo Forecast, Geocoding, and Air Quality APIs (**model-based only — no official severe-weather warning/CAP feed**).

### 2.1 Existing Interactive Features Inspected (`34` features)

| # | Area | Feature / Interaction | Verified Source File(s) | Status |
|---|---|---|---|---|
| 1 | Shell | Startup splash loader (750–1750 ms) | `src/app/components/app-loader/app-loader.ts` | Existing |
| 2 | Shell | Online / offline banner | `src/app/app.ts`, `src/app/app.html` | Existing |
| 3 | Shell | Desktop vertical sidebar (6 routes, tooltips) | `src/app/components/sidebar/sidebar.ts`, `.html`, `.scss` | Existing |
| 4 | Shell | Mobile 5-tab bottom bar (Home, Forecast, Cities, Air, More) | `src/app/components/sidebar/sidebar.ts`, `.html`, `.scss` | Existing |
| 5 | Shell | Mobile "More" bottom sheet open/close | `src/app/components/sidebar/sidebar.ts`, `.html` | Existing |
| 6 | Shell | Brand logo 3D tilt & click pop (`triggerPop`) | `src/app/components/brand-logo/brand-logo.ts`, `.html` | Existing |
| 7 | Navbar | GPS "Use my location" button, loading & error | `src/app/components/navbar/navbar.ts`, `.html` | Existing |
| 8 | Navbar | Expanding live city search capsule & clear button | `src/app/components/live-search/live-search.ts`, `.html` | Existing |
| 9 | Navbar | City suggestion selection + teal wipe confirmation | `src/app/components/live-search/live-search.ts`, `.html` | Existing |
| 10 | Navbar | Search suggestion drag-start to save folder | `src/app/components/live-search/live-search.ts`, `.html` | Existing |
| 11 | Navbar | Notification bell & bell swing on new unread alert | `src/app/components/notification-center/notification-center.ts`, `.html` | Existing |
| 12 | Navbar | Notification "Mark all read" envelope flip toggle | `src/app/components/notification-center/notification-center.ts`, `.html` | Existing |
| 13 | Navbar | Individual alert row read/unread toggle | `src/app/components/notification-center/notification-center.ts`, `.html` | Existing |
| 14 | Navbar | Optical-glass Theme Switch (click & drag Sun↔Moon) | `src/app/components/theme-switch/theme-switch.ts`, `.html` | Existing |
| 15 | Navbar | "Visit Developer" external link | `src/app/components/navbar/navbar.html` | Existing |
| 16 | Dashboard | Mobile Quick Hub strip (16-day, AQI, Cities, Stats, Share) | `src/app/pages/dashboard/dashboard.ts`, `.html` | Existing |
| 17 | Hero | Liquid Glass hero tilt & sheen | `src/app/components/current-weather/current-weather.ts`, `.html` | Existing |
| 18 | Hero | Manual Refresh & Retry buttons + skeleton | `src/app/components/current-weather/current-weather.ts`, `.html` | Existing |
| 19 | Hero | Next 3-day forecast card selection | `src/app/components/current-weather/current-weather.ts`, `src/app/components/forecast-card/forecast-card.html` | Existing |
| 20 | Hero | "Check Full Stats" CTA (`/forecast`) | `src/app/components/current-weather/current-weather.ts`, `.html` | Existing |
| 21 | Highlights | 6 highlight cards + "More weather details" disclosure | `src/app/components/weather-highlights/weather-highlights.ts`, `.html` | Existing |
| 22 | Charts | Metric tabs (Temperature, Feels like, Rain, Humidity, Wind, UV, Pressure) | `src/app/components/temperature-chart/temperature-chart.ts`, `.html` | Existing |
| 23 | Charts | Time range dropdown (`<app-fancy-select variant="chart">`) | `src/app/components/temperature-chart/temperature-chart.html`, `src/app/components/fancy-select/fancy-select.ts` | Existing |
| 24 | Charts | Chart data-point click (`selectHour` / `selectDay`) | `src/app/components/temperature-chart/temperature-chart.ts` | Existing |
| 25 | Cities | Drag-to-folder city saver (`<app-save-city-folder>`) | `src/app/components/save-city-folder/save-city-folder.ts`, `.html` | Existing |
| 26 | Cities | Drag-to-reorder & move up/down buttons | `src/app/components/other-cities/other-cities.ts`, `.html` | Existing |
| 27 | Cities | Pin-to-top thumbtack animation + FLIP glide | `src/app/components/other-cities/other-cities.ts`, `src/app/services/saved-cities.ts` | Existing |
| 28 | Cities | Favorite star animation + rolling local count pill | `src/app/components/favorite-star/favorite-star.ts`, `src/app/components/other-cities/other-cities.html` | Existing |
| 29 | Cities | Remove saved city & preview retry | `src/app/components/other-cities/other-cities.html`, `src/app/services/saved-cities.ts` | Existing |
| 30 | Solar | Sun & Moon tracker arc, countdown, moon phase | `src/app/components/sun-tracker/sun-tracker.ts`, `.html` | Existing |
| 31 | AQI | US/EU AQI gauge, category, pollutants, retry | `src/app/components/air-quality/air-quality.ts`, `.html` | Existing |
| 32 | Share | "Send to someone" paper plane, Forecast/App toggle, Copy/WhatsApp/Email | `src/app/components/share-forecast/share-forecast.ts`, `.html` | Existing |
| 33 | Forecast | 7-day / 16-day toggle + dual-spring Date Pagination + range rows | `src/app/pages/forecast/forecast.ts`, `src/app/components/date-pagination/date-pagination.ts` | Existing |
| 34 | Settings & 404 | 7 custom dropdowns, 3 checkboxes, Clear Cache, Reset Preferences, Compass Otter CTA | `src/app/pages/settings/settings.ts`, `.html`, `src/app/components/compass-otter/compass-otter.ts`, `src/app/pages/not-found/not-found.ts` | Existing |

---

## 3. Phase 2 — Category Assessment Under Single-Asset Policy

| # | Category | Classification | Revised Decision |
|---|---|---|---|
| 1 | App launch & splash screen | Existing (`AppLoader`) | **Silent.** No custom launch audio file (respects Android startup polish & web autoplay policies). |
| 2 | Button clicks & signature UI | Existing | **Native Android `SoundEffectConstants.CLICK` on select meaningful actions only** (no custom `.ogg`). Silent on web. |
| 3 | Search & location selection | Existing (`LiveSearch`, `Navbar.useMyLocation`) | **Native `CLICK` only** when confirming a city selection or tapping GPS (no custom `.ogg`). Silent while typing. |
| 4 | Weather refresh | Existing (`CurrentWeather.refresh`) | **Silent or subtle native `CLICK` on manual tap only** (no custom `.ogg`). Never on background polling. |
| 5 | Weather loading & completion | Existing (`Weather.isLoading`) | **Silent.** Visual spinner/skeleton + updated timestamp are sufficient; no custom audio asset. |
| 6 | Current weather conditions | Existing (`CurrentWeather`) | **Silent.** No custom condition audio stings. |
| 7 | Rain & thunder weather effects | Existing WMO codes (`51–67`, `80–82`, `95–99`) | **No ambient SFX.** Rain/thunder alerting uses OS notification channels sharing **`notification.ogg`**. |
| 8 | Snow & wind effects | Existing WMO codes & wind fields | **Silent.** Wind gusts alert via notification channel sharing **`notification.ogg`**. |
| 9 | Sunrise & sunset interactions | Existing (`SunTracker`) | **Silent in-app.** Optional future scheduled notification can share **`notification.ogg`**. |
| 10 | Temperature & forecast interactions | Existing (`DatePagination`, `ForecastCard`, `TemperatureChart`) | **Optional native `CLICK` on date pagination step / card select only** (no custom `.ogg`). Silent on chart scrubbing. |
| 11 | UV index alerts | Existing in-app (`uv_index_max >= 6`) | **Uses shared `notification.ogg`** (channel `weather_uv_v1`). |
| 12 | Severe weather warnings | **Requires official feed + backend push** | **Uses shared `notification.ogg`** (channel `weather_severe_v1`, distinct importance & triple vibration). |
| 13 | Rain probability alerts | Existing in-app (`precipitation_probability_max >= 60`) | **Uses shared `notification.ogg`** (channel `weather_rain_v1`, high importance & double vibration). |
| 14 | Daily weather notifications | **Requires native Android Local Notifications** | **Uses shared `notification.ogg`** (channel `weather_daily_v1`, default importance & calm/no vibration). |
| 15 | Error & network connection alerts | Existing (`App.online`, error states, `NotFoundPage`) | **Silent / visual banners & Compass Otter.** No custom error `.ogg` file required. |
| 16 | Settings & toggle interactions | Existing (`ThemeSwitch`, `FancySelect`, checkboxes) | **Native Android `CLICK` on meaningful commits** (optional; avoid double-playing if WebView already plays view clicks). No custom `.ogg`. |
| 17 | Navigation & page transitions | Existing (`Sidebar` rail, 5-tab bar, `More` sheet) | **Silent / OS default tap behavior.** No custom navigation audio files. |
| 18 | Background & ambient weather audio | Not present (out of scope) | **Removed from scope.** No ambient loop assets or Foreground Service media player required. |

---

## 4. Phase 3 — Revised Complete Sound Inventory

### 4.1 Custom Audio Assets (`1` total file)

| Sound ID | Name | Filename | Shared Notification Categories | Verified Trigger Sources | Type | Format | Loop | Interrupt. | Background? | Setting Control |
|---|---|---|---|---|---|---|---|---|---|---|
| `NTF_SHARED_01` | Shared Weather Notification Chime | **`notification.ogg`** | Rain, UV, Forecast Insights (Wind / Temp / AQI), Daily Digest, Thunderstorm Alerts, Severe Weather Warnings | In-app rules: `src/app/components/notification-center/notification-center.ts` (lines 189–238). OS delivery: future Capacitor Local Notifications & FCM push. | `EXISTING` (in-app) / `NATIVE` (OS channels) / `BACKEND` (official severe push) | OGG Vorbis, 44.1 or 48 kHz, mono, short chime (~1 s), −14 to −16 LUFS, peak −1 dBFS | No | Yes | **Yes** (via Android OS notification channels) | `WeatherPreferences.notifications` + Android per-channel system sound/vibration settings |

> **Uploaded audio sample note:** A short, soft melodic notification chime was attached to the revision request. Before committing it into `android/app/src/main/res/raw/notification.ogg`, verify format (`OGG Vorbis`), sample rate (`44.1 kHz` or `48 kHz`), mono channel mix, peak ceiling (`-1 dBFS`), leading silence trim (`< 10 ms`), and distribution rights.

### 4.2 Native Android System Sound Effects (`0` custom files — `AudioManager.playSoundEffect()`)

Guarded by `Capacitor.isNativePlatform()`. Respects Android system **Touch Sounds**, **Ringer Mode**, and **DND**. **Test on a real Android device** before shipping to avoid double clicks with WebView's own click sounds.

| Effect ID | Android Constant | Component | Verified Source Location | Trigger Condition | Cooldown | Policy |
|---|---|---|---|---|---|---|
| `SYS_FX_SEARCH_CONFIRM` | `SoundEffectConstants.CLICK` | `LiveSearch` | `src/app/components/live-search/live-search.ts` (`selectCity()`) | User confirms a city suggestion | 120 ms | Recommended |
| `SYS_FX_ENVELOPE_READ` | `SoundEffectConstants.CLICK` | `NotificationCenter` | `src/app/components/notification-center/notification-center.ts` (`toggleAllRead()`) | User marks all alerts read/unread | 120 ms | Recommended |
| `SYS_FX_STAR` | `SoundEffectConstants.CLICK` | `FavoriteStar` | `src/app/components/favorite-star/favorite-star.ts` (`onClick()`) | User stars/unstars a city | 120 ms | Recommended |
| `SYS_FX_PIN` | `SoundEffectConstants.CLICK` | `OtherCities` | `src/app/components/other-cities/other-cities.ts` (`togglePin()`) | User pins/unpins a city to top | 120 ms | Recommended |
| `SYS_FX_FOLDER_SAVE` | `SoundEffectConstants.CLICK` | `SaveCityFolder` | `src/app/components/save-city-folder/save-city-folder.ts` (`saveCity()`) | City saved into folder | 120 ms | Recommended |
| `SYS_FX_SEND` | `SoundEffectConstants.CLICK` | `ShareForecast` | `src/app/components/share-forecast/share-forecast.ts` (`triggerSent()`) | Share/copy confirmed | 150 ms | Recommended |
| `SYS_FX_DATE_STEP` | `SoundEffectConstants.NAVIGATION_LEFT` / `NAVIGATION_RIGHT` (or `CLICK`) | `DatePagination` | `src/app/components/date-pagination/date-pagination.ts` (`step()` / `pick()`) | User steps day left/right | 120 ms | Optional |
| `SYS_FX_THEME_SWITCH` | `SoundEffectConstants.CLICK` | `ThemeSwitch` | `src/app/components/theme-switch/theme-switch.ts` (`applyDarkState()`) | User flips Day ↔ Night | 150 ms | Optional (verify no WebView double click) |
| `SYS_FX_LOGO_POP` | `SoundEffectConstants.CLICK` | `BrandLogo` | `src/app/components/brand-logo/brand-logo.ts` (`triggerPop()`) | User taps logo | 150 ms | Optional |

### 4.3 Explicitly Silent Interactions (Do NOT Trigger Audio)
- Hovering cards, tooltips, Liquid Glass tilt (`pointermove`).
- Typing characters into `LiveSearch`.
- Live 1-second `SunTracker` countdown ticks.
- Chart hover/tooltip scrubbing in `TemperatureChart`.
- Background polling timers (`weather.ts` 60 s, `air-quality.ts` 60 m, `saved-cities.ts` 30 m).
- Ordinary route tab switches, `More` sheet, dropdown open/close, and refresh buttons unless tested and explicitly preferred.
- Startup splash screen (`AppLoader`).

---

## 5. Summary Counts

- **Existing interactive features inspected:** `34`
- **Existing audio implementations found:** `0`
- **Custom audio files required:** **`1`** (`notification.ogg`)
- **Obsolete notification/UI/ambience files removed from spec:** `28` (was `29` → now **`1`**)
- **Android notification channels sharing `notification.ogg`:** **`6`**
- **Native Android system UI effects (`AudioManager.playSoundEffect()`):** `6` recommended + `3` optional (`0` bundled files)
