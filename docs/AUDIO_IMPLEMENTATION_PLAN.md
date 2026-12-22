# Weather Now — Audio Implementation Plan (Revised: Single Asset + Native System SFX)

> **Status (2026-12-22 — Implemented Steps 1–6):** `notification.ogg` (`6,952 B`), Capacitor 9 Android project, `SystemSoundPlugin.java`, `SoundService` (`src/app/services/sound.ts` using lazy `Injector.get(Weather)`), `NativeNotifications` (`src/app/services/native-notifications.ts`), upfront creation of all 6 channels in `MainActivity.java`, and Settings UI integration are complete. Step 7 manual speaker/dialog testing & Step 8 optional FCM backend remain pending.

---

## 1. Simplified Technology Choice (Zero Extra Audio Libraries)

| Use Case | Technology | Bundled Assets | Why This Choice |
|---|---|---|---|
| **All OS notifications** (Rain, UV, Insights, Daily, Thunder, Severe — background/closed) | Android `NotificationChannel`s via `@capacitor/local-notifications` (+ FCM backend later for real-time severe push) | **`1` file:** `android/app/src/main/res/raw/notification.ogg` | Native OS delivery, works when app is closed, single file to maintain, per-channel importance & vibration preserved |
| **Selective UI interaction feedback** (Android app only) | Native Android **`AudioManager.playSoundEffect()`** via tiny custom Capacitor Kotlin plugin (~35 lines) | **`0` files** | Zero asset size, zero Web Audio latency/memory, respects Android system Touch Sounds / silent / DND automatically |
| **Optional foreground in-app notification chime** (Chrome/Vercel or Android foreground) | Lightweight HTML5 `Audio` (or minimal Web Audio single-buffer decode) reading `/assets/audio/notification.ogg` | Optional copy of the same `notification.ogg` in `public/assets/audio/` | Simple single-file playback, zero audio library needed (or skip completely for 0 KB web audio!) |
| **Web UI clicks / hovers / ambience** | **None (silent)** | **`0` files** | Clean UX, zero autoplay errors, zero Vercel bundle bloat, zero battery drain |

> **Library verdict:** **Do NOT install** Howler.js, Tone.js, SoundManager2, or any third-party native-audio npm package.

---

## 2. Minimal Angular Service Design (`SoundService`)

When ready to implement later, create **one** lean root service:
`src/app/services/sound.ts` (~70–90 lines — dramatically simpler than the old 29-sound Web Audio bus!).

```text
SoundService (@Injectable({ providedIn: 'root' }))
 ├── Preferences (optional fields in WeatherPreferences / localStorage['weather-units'])
 │    ├── uiSounds: boolean           (default: true on Android native; ignored/no-op on Web)
 │    └── notifications: boolean      (already exists in WeatherPreferences!)
 ├── Cooldown map (Map<string, number>) — prevents rapid double-taps (120–150 ms)
 ├── click(key = 'default'): void
 │    └── If !Capacitor.isNativePlatform() || !uiSounds() || document.hidden → return (no-op on Vercel!)
 │    └── Check cooldown → call SystemSound.playClick()
 ├── navStep(dir: 'left' | 'right'): void (optional, for DatePagination)
 │    └── Same guards → SystemSound.playNav({ direction: dir })
 └── playNotificationChime(): void (OPTIONAL — only if public/assets/audio/notification.ogg is added)
      └── Single Audio('/assets/audio/notification.ogg') with cooldown 2000 ms
      └── Only when app is foreground & visible (OS channel handles background/closed!)
```

### Key Safeguards
1. **Zero Vercel / Chrome breakage:** Native plugin calls sit strictly behind `Capacitor.isNativePlatform()` (returning immediately as a no-op in browsers and jsdom unit tests).
2. **Respects Android device settings:** `AudioManager.playSoundEffect()` honors system Touch Sounds, silent/vibrate mode, and Do Not Disturb — never overrides device volume.
3. **Zero overlap & spam:** Per-action cooldown (`120–150 ms` UI clicks, `2000 ms` foreground notification chime).
4. **No duplicate notification sound:** While app is foreground and visible, play **either** foreground chime **or** OS notification sound — never both.
5. **No battery impact:** Zero looping audio, zero background `AudioContext`, zero polling sounds, zero extra network requests.

---

## 3. Selective Native Click Integration Hooks (Only Meaningful Actions)

| Component | Method | File Path | Native Call | Rationale |
|---|---|---|---|---|
| `LiveSearch` | `selectCity()` | `src/app/components/live-search/live-search.ts` | `sound.click('search')` | Confirms city switch |
| `NotificationCenter` | `toggleAllRead()` | `src/app/components/notification-center/notification-center.ts` | `sound.click('read')` | Confirms envelope mark-all-read |
| `FavoriteStar` | `onClick()` | `src/app/components/favorite-star/favorite-star.ts` | `sound.click('star')` | Tactile feedback on favorite toggle |
| `OtherCities` | `togglePin()` | `src/app/components/other-cities/other-cities.ts` | `sound.click('pin')` | Tactile snap on pin-to-top |
| `SaveCityFolder` | `saveCity()` | `src/app/components/save-city-folder/save-city-folder.ts` | `sound.click('save')` | Confirms city saved to folder |
| `ShareForecast` | `triggerSent()` | `src/app/components/share-forecast/share-forecast.ts` | `sound.click('send')` | Confirms share/copy succeeded |
| `DatePagination` *(optional)* | `step()` | `src/app/components/date-pagination/date-pagination.ts` | `sound.navStep(...)` | Crisp day step feedback |
| `ThemeSwitch` *(optional)* | `applyDarkState()` | `src/app/components/theme-switch/theme-switch.ts` | `sound.click('theme')` | Test first to prevent WebView double-click |
| `BrandLogo` *(optional)* | `triggerPop()` | `src/app/components/brand-logo/brand-logo.ts` | `sound.click('logo')` | Light playful pop on tap |

**Keep silent:** hovers, tilt, typing, chart scrubbing, background timers, splash loader, error banners, and ordinary nav/dropdown taps.

---

## 4. Revised Step-by-Step Implementation Order

1. **Step 1 — DONE:** Mastered `notification.ogg` (OGG Vorbis, mono, `48 kHz`, `0.48 s`, `−15 LUFS`, peak `−1.0 dBFS`, `6,952 B`).
2. **Step 2 — DONE:** Capacitor `9.2.0` + `@capacitor/geolocation@9.0.1` + `@capacitor/local-notifications@9.0.1` synced into `android/`.
3. **Step 3 — DONE:** Placed single asset at **`android/app/src/main/res/raw/notification.ogg`** (web bundle kept at 0 bytes extra audio).
4. **Step 4 — DONE:** Added minimal **`SystemSoundPlugin.java`** (Java matching `MainActivity.java`) and registered in `MainActivity.onCreate()`.
5. **Step 5 — DONE:** Added **`SoundService`** (`src/app/services/sound.ts`, lazy `Injector` guard so web/unit tests never trigger extra API fetches) + `uiSounds` toggle in `SettingsPage`, wired selectively to `LiveSearch`, `NotificationCenter`, `FavoriteStar`, `OtherCities`, `SaveCityFolder`, and `ShareForecast`.
6. **Step 6 — DONE (verified on `LAVA LT4901`):** Registered all 6 channels (`weather_rain_v1`, `weather_uv_v1`, `weather_insights_v1`, `weather_daily_v1`, `weather_thunder_v1`, `weather_severe_v1`) in `MainActivity.java` with `USAGE_NOTIFICATION` and shared `R.raw.notification`.
7. **Step 7 — PARTIAL (manual tablet audio check pending):** `POST_NOTIFICATIONS` opt-in flow, sample notification button, and `dumpsys` channel verification are done; manual speaker sound, vibration feel, Touch Sounds toggle, and tap-to-open UX remain to be tested on `LAVA LT4901`.
8. **Step 8 — Optional Future Backend Push:** Integrate Firebase Cloud Messaging (FCM) + official severe-weather warning feed (IMD/NWS/MeteoAlarm) targeting `weather_severe_v1` and `weather_thunder_v1` for real-time closed-app alerts.
