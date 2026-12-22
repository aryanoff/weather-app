# Weather Now — Final Android Permission Audit

**Date:** 2026-12-22
**App ID:** `com.aryan.weathernow`
**Device Tested:** `LAVA LT4901` (Android 15, WebView `159.0.8154.58`)
**Merged Manifest:** `android/app/build/intermediates/merged_manifest/debug/processDebugMainManifest/AndroidManifest.xml`

---

## 1. Merged Permissions & Runtime Verification Matrix

| Permission | Source | Granted at Launch? | Live Device Verification |
|---|---|---|---|
| `android.permission.INTERNET` | App manifest | Yes (install) | **VERIFIED** (Open-Meteo live data loaded) |
| `android.permission.ACCESS_NETWORK_STATE` | App manifest | Yes (install) | **VERIFIED** (install grant) |
| `android.permission.RECEIVE_BOOT_COMPLETED` | `@capacitor/local-notifications@9.0.1` | Yes (install) | **VERIFIED** (install grant) |
| `android.permission.WAKE_LOCK` | `@capacitor/local-notifications@9.0.1` | Yes (install) | **VERIFIED** (install grant) |
| `android.permission.ACCESS_COARSE_LOCATION` | App manifest | **No** (`false`) | **VERIFIED** via `Geolocation.checkPermissions()`: `prompt` (fresh) → `granted` (approx-only) → revoked cleanly |
| `android.permission.ACCESS_FINE_LOCATION` | App manifest | **No** (`false`) | **VERIFIED** via `Geolocation.checkPermissions()`: `prompt` (fresh) → `prompt` (approx-only) → `granted` (precise) → revoked cleanly |
| `android.permission.POST_NOTIFICATIONS` | App manifest + plugin | **No** (`false`) | **VERIFIED** via `LocalNotifications.checkPermissions()`: `prompt` (fresh) → `granted` (after `pm grant`) → revoked cleanly |
| `android.permission.SCHEDULE_EXACT_ALARM` | `@capacitor/local-notifications@9.0.1` | Special (default) | **FIX VERIFIED:** Plugin defaults `isExactNotification: true`, which opened `REQUEST_SCHEDULE_EXACT_ALARM` Settings on Android 15. Patched `native-notifications.ts` to `isExactNotification: false` — scheduling now succeeds silently without redirecting! Consider stripping from Play builds via `tools:node="remove"` after verifying inexact behavior. |
| `android.permission.USE_LOCATION_BUTTON` | `@capacitor/geolocation@9.0.1` | SDK 37+ | **MERGED** by plugin (Android 17+ location button support) |

### Hardware Feature
- `<uses-feature android:name="android.hardware.location.gps" android:required="false" />` (Wi-Fi tablets supported)

### GPS Disabled Check (`location_mode=0`)
- **VERIFIED:** `Geolocation.checkPermissions()` rejected with `"Location services are not enabled."` (handled cleanly by `Location.useNativeLocation()` in `src/app/services/location.ts`). Restored `location_mode=3` immediately after test.

### All 6 Notification Channels & Single Audio Resource (`dumpsys notification --noredact`)
- **VERIFIED LIVE:** All 6 channels registered by `MainActivity.createWeatherNotificationChannels()` with `USAGE_NOTIFICATION`, `CONTENT_TYPE_SONIFICATION`, and shared **`mSound=android.resource://com.aryan.weathernow/2131558400`** (`res/raw/notification.ogg`, `6,952 B`, OGG Vorbis mono 48 kHz, `0.48s`):
  - `weather_rain_v1` (`imp=4`, `[0,140,90,140]`)
  - `weather_uv_v1` (`imp=3`, `[0,120]`)
  - `weather_insights_v1` (`imp=3`, `[0,120]`)
  - `weather_daily_v1` (`imp=3`, vibration OFF)
  - `weather_thunder_v1` (`imp=4`, `[0,200,100,200]`)
  - `weather_severe_v1` (`imp=4`, `[0,220,100,220,100,220]`)
- **Live Notification Post VERIFIED:** Sample notification `id=1099` (`"Weather Now QA Check"`) scheduled with `isExactNotification: false`, **posted live** on `weather_daily_v1` (`icon=0x7f07007c`, `color=0xff5d63ff`), and 2 `TimedNotificationPublisher` alarms confirmed in `dumpsys alarm`.

---

## 2. Still Requires Manual Hardware Interaction
- Triggering the actual **OS permission dialog UI** by tapping **"Use my location"** and Settings **"Forecast insights"** / **"Send sample notification"** (automated test used `pm grant` / `pm revoke` and CDP plugin calls).
- Confirming **denied-permission recovery UX** interactively in the navbar/Settings UI after pressing "Don't allow".
- Confirming **audible `notification.ogg` playback** and **vibration intensity** on the physical tablet speaker/motor.
- Confirming **no cold-launch popups** on an untouched first boot (code & `dumpsys` confirm `granted=false` on fresh install).
