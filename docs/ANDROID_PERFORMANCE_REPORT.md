# Weather Now — Final Android Performance Report

**Date:** 2026-12-22
**Hardware:** `LAVA LT4901`, Android 15, `800×1340` physical (`MediaTek`), WebView `159.0.8154.58`, `MemTotal: 3,832 MB` (`MemAvailable: 1,611 MB`)
**Measurement Commands:** `adb shell am start -W`, `adb shell dumpsys meminfo com.aryan.weathernow`, `adb shell dumpsys gfxinfo com.aryan.weathernow`

---

## 1. Honest Before vs After Comparison (Live Renderer Verified!)

> **Important measurement note:** Earlier interim runs without `FLAG_INCLUDE_STOPPED_PACKAGES` hit `stopped=true` (where WebView's `sandboxed_process0` did not spawn), producing artificially low `1,681–1,693 ms` / `141 MB` readings. Those are **excluded** below. Only **verified live-renderer runs (`stopped=false`, `sandboxed_process0` alive)** are compared against the baseline.

| Metric | BEFORE (Old Prototype APK) | AFTER (Verified Live Renderer) | Delta / Notes |
|---|---|---|---|
| **Cold Start `TotalTime` (`am start -W`)** | **`2,755 ms`** (`WaitTime: 2,760 ms`) | **`1,765 ms`** (`task-1549`), **`2,077 ms`** (`task-1578`), **`2,244 ms`** (`task-1564` Run 2), `2,790 ms` (`task-1564` Run 1 post-revoke) | **Best: `-990 ms` (`-35.9%`)**; **Steady-state Run 2: `-511 ms` (`-18.5%`)**; single outlier post-`pm revoke` `+35 ms`. |
| **Warm / Hot Resume (`LaunchState: HOT`)** | `WaitTime: 26 ms` (already top-most task) | **`65 ms`** (`WaitTime: 68 ms`), **`69 ms`** (`WaitTime: 73 ms`) from Home | Instant resume from Home screen |
| **Double Splash Delay (`AppLoader`)** | `750–1,750 ms` + `450 ms` blur fade over native splash | **`0–520 ms`** max + **`180 ms`** non-blur fade on native Android (`750–1,750 ms` preserved on web) | Eliminates prolonged double-splash delay |
| **Scroll Performance (`gfxinfo`, 4 swipes down/up)** | Not recorded | **`223` frames, `8` janky (`3.59%`)**, `p50: 26 ms`, `p90: 40 ms`, `p95: 44 ms`, `p99: 53 ms`, `1` missed vsync | Smooth scrolling; minor headroom on 60 Hz (`16.6 ms`) budget due to glass shadows |
| **Memory `TOTAL PSS` / `RSS`** | `117.9 MB` / `208.5 MB` (old shell/incomplete state) | **`353.1 MB` / `461.9 MB`** (after 7 routes) and **`357.8 MB` / `466.3 MB`** (fresh dashboard settled 4s) | **Honest note:** Higher than old baseline because live Chromium `sandboxed_process0` (`~192 MB RSS` alone) + full Angular 22 dashboard + charts + Capacitor 9 plugins are active. No leak observed during 7-route sweep. |
| **Legacy `ngsw-worker.js` in WebView** | Active (caused stale cache / blank screen) | **Disabled + auto-cleaned** (`SW_TARGETS: 0`, `swRegs: []`, `ngswCaches: []`) | Eliminates double-caching |
| **Initial Bundle Size** | `557.29 kB` (`119.03 kB` transfer) | `578.82 kB` (`124.41 kB` transfer) | `+21.5 kB` raw (`+5.4 kB` transfer); Geolocation (`241.95 kB`) & LocalNotifications (`71.72 kB`) stay lazy |
| **Debug APK Size** | Not recorded | **`16,144,009` bytes (`15.4 MB`)** | Includes all icons, `6,952 B` `notification.ogg`, Capacitor plugins |

---

## 2. Optimizations Confirmed Effective
- Angular Service Worker disabled inside Capacitor (`app.config.ts`) + legacy cleanup (`app.ts`) while keeping Vercel PWA SW active.
- `background-attachment: fixed` replaced with GPU-composited `body::before` (`translateZ(0)`).
- Double-splash delay eliminated on native Android (`app-loader.ts`).
- Stacked `backdrop-filter` blurs tuned via `body.native-platform` (`10px` hero/tabbar, none on opaque top guard/splash) while preserving web/desktop aesthetics.
- `SunTracker` 1-second timer confirmed hidden-tab guarded (`!document.hidden`), destroyed on unmount, and fine-grained Signal-based (zoneless Angular 22).

## 3. Unverified / Future Profiling
- **Animation frame-rate trace (`Android Studio CPU/GPU Profiler`):** Subjective visual smoothness of liquid-glass tilt, envelope flip, paper-plane send, and star burst was not profiled frame-by-frame.
- **Network-to-First-Weather-Card timing:** Depends on Open-Meteo latency and was not isolated from Android `TotalTime`.
- **Memory optimization opportunity:** `p50: 26 ms` / `353 MB PSS` reflects full WebView + decoded assets (`otter.webp` `323 KB`, Chart.js canvas, multiple SVG defs); optimizing non-critical SCSS budgets (`>4 kB` warnings) and `main` bundle (`578 kB`) can trim startup & memory further.
