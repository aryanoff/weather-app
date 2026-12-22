# Weather Now — Android Notification & System Sound Architecture (Revised)

> **Status (2026-12-22 — Implemented & channel-verified on `LAVA LT4901`):** Capacitor `9.2.0`, `@capacitor/local-notifications@9.0.1`, `android/app/src/main/res/raw/notification.ogg` (`6,952 B`), upfront registration of all 6 channels in `MainActivity.java`, `NativeNotifications` (`src/app/services/native-notifications.ts`), and minimal Java **`SystemSoundPlugin.java`** are implemented. All 6 channels were verified live via `dumpsys notification --noredact` with `USAGE_NOTIFICATION` and `R.raw.notification` (`2131558400`). Live closed-app severe-weather push still requires a backend + FCM.

---

## 1. Current Codebase vs Native / Backend Requirements

Today, `NotificationCenter` (`src/app/components/notification-center/notification-center.ts`, lines 178–242) computes **in-app forecast insights only** while the app is open:

- Rain likely: `precipitation_probability_max >= 60`
- High UV: `uv_index_max >= 6`
- Strong wind gusts: `wind_gusts_10m_max >= 40`
- Elevated US AQI: `us_aqi > 100`
- Temperature shift: `|today.temperature_2m_max - tomorrow.temperature_2m_max| >= 8`

### Delivery Matrix (All Categories Share `notification.ogg`)

| Category | Existing Data Source | Delivery When App Closed? | Required Stack | Sound Resource |
|---|---|---|---|---|
| **Rain alerts** | Open-Meteo `daily.precipitation_probability_max` | Pre-scheduled: Yes. Live changes: Needs backend/WorkManager. | `@capacitor/local-notifications` (or FCM for live) | `notification.ogg` |
| **UV index alerts** | Open-Meteo `daily.uv_index_max` | Same as rain | `@capacitor/local-notifications` | `notification.ogg` |
| **Forecast insights** (Wind, Temp, AQI) | Open-Meteo forecast & air-quality API | Pre-scheduled on last fetch; real-time requires backend | `@capacitor/local-notifications` (or FCM) | `notification.ogg` |
| **Daily weather digest** | Open-Meteo `daily[0]` summary | Yes (scheduled alarm using cached forecast; backend cron for always-fresh text) | `@capacitor/local-notifications` (or FCM + server cron) | `notification.ogg` |
| **Thunderstorm alerts** | WMO codes `95, 96, 99` (model-based, **not** official warnings) | Only if pre-scheduled; sudden storms require backend push | `@capacitor/push-notifications` + backend polling | `notification.ogg` |
| **Severe weather warnings** | **Not present in repo** | **No** without backend push | Official warning feed (IMD / NWS / MeteoAlarm) + backend + FCM | `notification.ogg` |

> **Honesty note:** Open-Meteo provides **model-based forecasts**, not official government severe-weather warnings. Always label model-derived alerts accurately.

---

## 2. Android Notification Channels (API 26+ / Android 8.0+)

Every category keeps its **own Android Notification Channel** so users can independently adjust importance, vibration, or mute each type in Android Settings — while **ALL 6 channels share the single `notification.ogg` resource**.

| Channel ID | User-Visible Name | Importance | Sound (`res/raw/`) | Vibration Pattern | Visibility | User Control |
|---|---|---|---|---|---|---|
| `weather_rain_v1` | Rain Alerts | `4` (`HIGH`) | **`notification.ogg`** | Short double pulse | Public | Per-channel OS mute/vibration + in-app toggle |
| `weather_uv_v1` | UV Index Alerts | `3` (`DEFAULT`) | **`notification.ogg`** | Single gentle pulse | Public | Per-channel OS mute/vibration + in-app toggle |
| `weather_insights_v1` | Forecast Insights (Wind, Temp & AQI) | `3` (`DEFAULT`) | **`notification.ogg`** | Single gentle pulse | Public | Per-channel OS mute/vibration + in-app toggle |
| `weather_daily_v1` | Daily Weather Digest | `3` (`DEFAULT`) | **`notification.ogg`** | Off (calm) | Public | Per-channel OS mute/vibration + optional time |
| `weather_thunder_v1` | Thunderstorm Alerts | `4` (`HIGH`) | **`notification.ogg`** | Urgent double pulse | Public | Per-channel OS mute/vibration + in-app toggle |
| `weather_severe_v1` | Severe Weather Warnings *(future)* | `4` (`HIGH` — Android API 26+ clamps `5`→`4`) | **`notification.ogg`** | Distinct triple pulse `[0,220,100,220,100,220]` | Public | Per-channel OS mute/vibration (DND bypass user-controlled only) |

### Sound Reference Format (Verify on Target Plugin Version)
- Place the file at: `android/app/src/main/res/raw/notification.ogg`
- Android raw URI format (native `NotificationChannel`):
  ```kotlin
  val soundUri = Uri.parse("android.resource://${context.packageName}/${R.raw.notification}")
  ```
- In `@capacitor/local-notifications`, pass `sound: 'notification.ogg'` (check exact installed major version docs — some versions accept either `'notification.ogg'` or `'notification'`; verify on a real Android 13/14 device!).
- Set `AudioAttributes` with `USAGE_NOTIFICATION` and `CONTENT_TYPE_SONIFICATION` when configuring channels natively in Kotlin.

### Critical Android 8+ Channel Sound Limitation
Once a channel is registered on Android 8.0+ (API 26+), its **sound, importance, and vibration are IMMUTABLE** to your app:
1. Calling `createChannel()` again with the same ID (`weather_rain_v1`) and a different sound or vibration is **silently ignored**.
2. To change a default sound/vibration in a future app update, create a **new versioned channel ID** (`weather_rain_v2`), optionally delete the old one (`deleteChannel('weather_rain_v1')`), and update notifications/FCM payloads to target `weather_rain_v2`.
3. To let users customize or silence an individual category, open Android's system channel screen via `Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS` (passing package name and channel ID).

---

## 3. Android 13+ (API 33+) Permissions & Scheduling

1. Declare in `android/app/src/main/AndroidManifest.xml`:
   ```xml
   <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
   ```
2. **Permission timing:** Never prompt immediately on first cold launch. Request `POST_NOTIFICATIONS` only when the user enables **"Forecast insights"** in Settings or taps an opt-in notification prompt card.
3. **Graceful denial:** If denied, keep the app fully functional — in-app `NotificationCenter` continues showing live weather insights.
4. **Daily digest alarms (Android 12+):** Prefer **inexact scheduling** so you avoid restricted `SCHEDULE_EXACT_ALARM` declarations on Google Play unless exact-minute delivery is strictly required.

---

## 4. Background, Foreground & Closed-App Behavior

| App State | Local Notification | FCM Push Notification (Backend) |
|---|---|---|
| **Foreground (visible)** | Suppress OS duplicate sound; show in-app `NotificationCenter` (and optionally play `/assets/audio/notification.ogg` once if foreground sound is enabled). | Intercept in JS listener → show in-app toast/update without double OS sound. |
| **Backgrounded** | OS displays tray card & plays `res/raw/notification.ogg` using channel settings. | Notification payload with `android.notification.channel_id` → OS plays `res/raw/notification.ogg`. |
| **Force-Closed / Killed** | Pre-scheduled alarms survive unless user explicitly tapped Force Stop in Android Settings. | FCM notification payload wakes OS notification tray (note: OEM battery savers may delay on Xiaomi/Oppo/Vivo/OnePlus). |
| **Device Reboot** | Re-registered when `RECEIVE_BOOT_COMPLETED` receiver is active. | Delivered normally once network reconnects. |

---

## 5. Native Android System UI Sounds (`AudioManager.playSoundEffect()`)

Instead of bundling custom UI `.ogg` files, use a **tiny custom Capacitor plugin** inside `android/` (~35 lines of Kotlin — **zero third-party npm audio plugins**):

### Implemented Minimal Native Bridge (`SystemSoundPlugin.java`)

- Implemented in **Java** (matching `MainActivity.java`, zero Kotlin Gradle plugin added) at `android/app/src/main/java/com/aryan/weathernow/SystemSoundPlugin.java`:
  - Uses `AudioManager.playSoundEffect(SoundEffectConstants.CLICK)` and `NAVIGATION_LEFT` / `NAVIGATION_RIGHT` on the main thread.
  - Registered inside `MainActivity.onCreate()` via `registerPlugin(SystemSoundPlugin.class)`.
  - Automatically respects Touch Sounds (`SOUND_EFFECTS_ENABLED`), silent/vibrate mode, and Do Not Disturb — zero extra permissions.
- **Avoiding double clicks in Android WebView:**
  - Some Android WebView builds play a view-level click sound automatically on tapped DOM buttons. Test on a physical Android device first; disable duplicate native triggering on elements that already produce a WebView click.

---

## 6. Vercel & Web Browser Safety

- Guard **every** native Capacitor call (`SystemSound`, `LocalNotifications`, `PushNotifications`) with `Capacitor.isNativePlatform()`.
- Lazy-import Capacitor native plugins dynamically so Vercel's browser bundle (`dist/weather-now/browser`) stays fast and zero Android code executes in Chrome.
- Keep `vercel.json` and `ngsw-config.json` unchanged (except adding `ogg` to lazy assets **only if** you decide to place an optional copy at `public/assets/audio/notification.ogg` for foreground Chrome alerts).
