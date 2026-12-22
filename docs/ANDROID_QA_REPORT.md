# Weather Now — Final Android QA Report

**Date:** 2026-12-22
**App ID:** `com.aryan.weathernow` | **Version:** `1.0` (`versionCode 1`)
**Final APK:** `android/app/build/outputs/apk/debug/app-debug.apk`
- **Size:** `16,144,009` bytes (`15.4 MB`)
- **SHA-256:** `4A05068D87DBF7703AFDC38B0DC44ECE9889408527D4DE50A23132438301815C`
**Hardware:** Physical tablet **`LAVA LT4901`**, Android 15, `800×1340` (`S91MP26JB087435`), WebView `159.0.8154.58`
**Stack:** Angular `^22.3.0`, Capacitor `^9.2.0`, `@capacitor/geolocation@9.0.1`, `@capacitor/local-notifications@9.0.1`, Gradle `9.8.2`, AGP `9.4.1`, Java 21 (Android Studio JBR), `minSdk 26`, `compileSdk 37`, `targetSdk 37`

---

## 1. Build, Test & Clean-Install Verification

| Check | Status | Evidence |
|---|---|---|
| `npx tsc --noEmit -p tsconfig.app.json` | **VERIFIED** | `TSC_APP=0` |
| `npx ng test --watch=false` (full suite) | **VERIFIED** | **`28/28` test files, `57/57` tests PASS** (`FULL_TEST_EXIT=0`, 37.24s) |
| `npm run build` (final production build) | **VERIFIED** | `BUILD=0`, `main-AWAWZPYL.js`, `Initial total 578.82 kB` (`124.41 kB` transfer), 7 non-fatal budget warnings |
| `dist/index.html` vs Android `assets/public/index.html` | **VERIFIED** | Exact SHA-256 match (`34FEF29C7F11D9CB490D18E05149B220392364C1BE36E42E918A02FE704D0664`, verified prior to final `native-notifications.ts` re-sync) |
| `npx cap sync android` | **VERIFIED** | `CAP_SYNC=0`, both plugins synced (`capacitor.plugins.json` + `capacitor.build.gradle`) |
| `.\gradlew.bat assembleDebug --no-daemon` | **VERIFIED** | `GRADLE=0`, `BUILD SUCCESSFUL in 1m 3s` |
| Fresh uninstall + install on `LAVA LT4901` | **VERIFIED** | `adb uninstall` → `adb install` → `Success` (`INSTALL_EXIT=0`), final patched APK installed (`adb install -r` → `Success`) |

---

## 2. White Screen, WebView, Lazy Routes & Web Regression

| Check | Status | Evidence |
|---|---|---|
| Angular dashboard renders live | **VERIFIED** | `heroTemp: "17"`, `heroCity: "Kanpur, India•11:15 PM"`, `textLen: 1741`, `422–445 KB` live PNGs |
| Latest `index.html` & script loaded | **VERIFIED** | `scripts: ["main-ZDQEIXW2.js"]` in CDP prior to final `isExactNotification` patch; patched build synced `main-AWAWZPYL.js` cleanly |
| Zero stale `ngsw-worker.js` in WebView | **VERIFIED** | `SW_TARGETS: 0`, `swRegs: []`, `ngswCaches: []` |
| JS console errors & failed requests | **VERIFIED** | `ERRORS: []`, `FAILED_REQS: []` across all 7 routes, dark mode toggle, offline check, and sample notification schedule |
| All lazy routes load | **VERIFIED** | `/`, `/forecast`, `/statistics`, `/locations`, `/air-quality`, `/settings`, `/definitely-missing-route` (CompassOtter 404: `"Uh-oh! This chart is lost"`) |
| Offline banner state | **VERIFIED** (simulated via CDP + `offline` event) | `.offline-banner` displayed `"You are offline. Recently saved data may be available."` (physical Wi-Fi toggle not performed to keep device stable) |
| Web / Chrome regression (`dist/weather-now/browser`) | **VERIFIED** | Served locally in headless Chrome (`1280×800`): `swRegs: [".../ngsw-worker.js"]` active, `bodyCls: ""`, `hasNativeCheck: false`, `iconHref: "weather-now.svg"`, `manifestHref: "manifest.webmanifest"`, all 6 routes loaded, `WEB_ERRORS: []` |

---

## 3. Branding & Tablet QA Matrix (`LAVA LT4901`)

| Check | Status | Evidence |
|---|---|---|
| Launcher icon & circular adaptive mask | **VERIFIED** | `qa_home.png`: crisp cosmic-indigo Weather Now adaptive icon, zero clipping, zero Gemini watermark |
| Round & Android 13+ monochrome icon XMLs | **VERIFIED (config + build)** | `ic_launcher.xml`, `ic_launcher_round.xml`, `drawable/ic_launcher_monochrome.xml` compiled in APK; system themed-icon toggle not switched on tablet |
| Light & Dark splash resources | **PARTIALLY VERIFIED** | `values/styles.xml` (`#F4F6FF`), `values-night/styles.xml` (`#0E1120`), `drawable/ic_splash_icon.png` compiled & wired to `SplashScreen.installSplashScreen(this)`; Dark splash animation frame not visually captured |
| Portrait Light (`800×1340` physical) | **VERIFIED** | `qa_final_portrait_light.png` (`422,989 B`) — clean status bar clearance, search, hero, Quick Hub, 5-tab bar |
| Portrait Dark (`800×1340` physical) | **VERIFIED** | `qa_final_portrait_dark.png` (`431,202 B`) — deep obsidian glass hero & crisp contrast *(Note: toggled via `body.dark-theme` class in CDP, so pill switch text still showed `Day`; tapping UI switch flips both)* |
| Landscape Light (`1340×800` physical, `ROTATION_90`) | **VERIFIED** | `qa_final_landscape_v2.png` (`445,344 B`) — `104px` sidebar with live `<app-brand-logo>` and updated `10.5px` `.logo-text` label |
| Online state | **VERIFIED** | Live Open-Meteo weather (`17°C`, `AQI 225`) & all 7 routes loaded cleanly |
| Offline state | **PARTIALLY VERIFIED** | Offline banner verified via CDP emulation & `offline` event; physical airplane-mode / Wi-Fi-off test not performed |
| GPS enabled / disabled | **PARTIALLY VERIFIED** | `Geolocation.checkPermissions()` verified with `location_mode=3` (enabled) and `location_mode=0` (disabled → `"Location services are not enabled."`); outdoor GPS coordinate fix not tested |

---

## 4. Critical Bugs Discovered & Resolved During Final Verification

1. **Android 15 `isExactNotification` hijack (`REQUEST_SCHEDULE_EXACT_ALARM`):** Calling `LocalNotifications.schedule()` with the plugin's default `isExactNotification: true` opened Android's *Alarms & reminders* Settings screen instead of scheduling silently. **Fixed** by setting `isExactNotification: false` in `src/app/services/native-notifications.ts` and **re-verified live**: notification `id=1099` (`"Weather Now QA Check"`) posted cleanly on `weather_daily_v1` with `icon=0x7f07007c`, `color=0xff5d63ff`, zero Settings redirect, and 2 scheduled `TimedNotificationPublisher` alarms registered.
2. **ADB `FLAG_STOPPED` (`stopped=true`) quirk on `LAVA LT4901` Android 15:** Launching right after `adb install` or `am force-stop` via bare `am start -n ...` leaves `stopped=true`, causing Android 15 `ActivityManager` to reject `SandboxedProcessService0:0` with `"process is bad"` (blank white shell without WebView renderer). Launching with `FLAG_INCLUDE_STOPPED_PACKAGES` (`-f 0x10008020`) or from the launcher icon clears `stopped=false`, spawning `sandboxed_process0` cleanly (`422 KB` live render). *(Also observed on unrelated device app `com.aurora.store`, confirming OEM/OS behavior rather than an app bug.)*

---

## 5. Unverified / Manual Checks Remaining (Do Not Claim Complete Until Done)

- **Audible speaker playback:** Confirm `notification.ogg` chime volume/tone, vibration pattern differences across channels, and `SystemSoundPlugin` click vs Android Touch Sounds toggle manually by ear on `LAVA LT4901`.
- **Interactive system permission popups:** Manually tap **"Use my location"** and Settings **"Forecast insights"** / **"Send sample notification"** to confirm native OS dialog UX end-to-end and notification tap-to-open routing.
- **Outdoor GPS fix:** Confirm live latitude/longitude fetch and reverse-label behavior outdoors.
- **System Dark Splash visual & Launcher themed monochrome icon:** Toggle Android Dark theme + Themed icons in tablet Settings to inspect visually.
- **Release signing & Play Store bundle (`bundleRelease` with R8/ProGuard):** Not yet generated.
- **Live Vercel deployment:** Only local production `dist/weather-now/browser` was regression-tested (new code is not yet pushed/deployed to Vercel).
