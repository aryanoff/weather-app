# Weather Now — Audio Asset Manifest (Revised: Single Asset)

> **Final Asset Policy:**
> Weather Now uses **ONE** custom audio file — **`notification.ogg`** — shared across all notification categories.
> **Zero** custom UI, navigation, refresh, search, toggle, error, launch, or ambient audio files are required.

---

## 1. Exact Required Directory Structure

### 1.1 Android Native Notification Resource (INSTALLED)

Placed at (transcoded from uploaded chime via `ffmpeg`, verified inside APK & `LAVA LT4901` channel URI `2131558400`):

```text
android/
  app/
    src/
      main/
        res/
          raw/
            notification.ogg
```

- **Resource name in Android:** `notification` (`R.raw.notification`)
- **Filename rules:** Lowercase `[a-z0-9_]` only, no spaces or hyphens — `notification.ogg` is 100% compliant.
- **Used by:** **ALL 6 Android notification channels** (rain, UV, forecast insights, daily digest, thunderstorm, severe weather).

### 1.2 Optional Angular Web Asset (ONLY if Foreground In-App Notification Sound is Desired)

> **Important Angular 22 Project Note:**
> Verified in `angular.json` (lines 25–29): this project serves static assets from **`public/`** (not `src/assets/`):
> ```json
> "assets": [{ "glob": "**/*", "input": "public" }]
> ```

If you also want `NotificationCenter` to play `notification.ogg` softly while the app is open in Chrome/Vercel (or Android WebView foreground without triggering an OS tray sound), place **one** copy at:

```text
public/
  assets/
    audio/
      notification.ogg
```

Runtime URL: **`/assets/audio/notification.ogg`**

- **If you want notifications to play audio ONLY via Android OS notification channels** (silent in Chrome/Vercel), you do **not** even need to place a copy in `public/assets/audio/` — keeping the web bundle at **0 bytes** of extra audio!
- If you do add `public/assets/audio/notification.ogg`, update `ngsw-config.json` (line 23) to include `ogg` inside the lazy `assets` group so the service worker caches it cleanly without bloating initial prefetch.

---

## 2. Obsolete Files Removed From Previous Manifest

All **28** previously listed custom audio files are **no longer required** and must **NOT** be sourced or added:

- ~~`system/` (`sys_launch_chime.ogg`, `sys_offline.ogg`, `sys_online.ogg`)~~ — Silent / visual only.
- ~~`ui/` (`ui_logo_pop.ogg`, `ui_theme_day.ogg`, `ui_theme_night.ogg`, `ui_search_open.ogg`, `ui_search_confirm.ogg`, `ui_envelope_read.ogg`, `ui_star_on.ogg`, `ui_pin_snap.ogg`, `ui_folder_drop.ogg`, `ui_send_plane.ogg`, `ui_toggle_tick.ogg`)~~ — Replaced by selective native Android `AudioManager.playSoundEffect()`.
- ~~`navigation/` (`nav_sheet_open.ogg`, `nav_tab_soft.ogg`)~~ — Silent / OS default behavior.
- ~~`weather/` (`wth_refresh_start.ogg`, `wth_refresh_done.ogg`, `wth_gps_lock.ogg`, `wth_error_soft.ogg`)~~ — Silent / visual feedback.
- ~~Separate `notifications/` & `alerts/` (`ntf_rain.ogg`, `ntf_uv.ogg`, `ntf_forecast_alert.ogg`, `ntf_daily_digest.ogg`, `alt_thunderstorm.ogg`, `alt_severe_warning.ogg`)~~ — Replaced by the **single shared `notification.ogg`**.
- ~~`ambience/` (`amb_rain_loop.ogg`, `amb_wind_loop.ogg`, `amb_calm_night_loop.ogg`)~~ — Out of scope.

---

## 3. Mastering Specifications for `notification.ogg`

| Property | Recommended Spec | Notes |
|---|---|---|
| Filename | `notification.ogg` | Exact match required for Android `res/raw/` |
| Container / Codec | OGG Vorbis | Natively supported by Android `NotificationManager` & Chrome |
| Duration | ~0.8 – 1.5 s | Crisp, memorable, not annoying on repeat alerts |
| Sample Rate | 44.1 kHz or 48 kHz | Standard Android playback rate |
| Channels | Mono | Smaller file, consistent across phone speakers & earpieces |
| Bitrate | 96 kbps (target) | Clear chime fidelity in ~12–28 KB |
| Loudness | −14 to −16 LUFS | Peak ceiling −1.0 dBFS to avoid speaker clipping |
| Leading Silence | `< 10 ms` | Ensures instant alert response |
| Trailing Tail | Smooth fade to silence | No abrupt click/pop at end |
| Target File Size | **<= 40 KB** | Minimal APK & PWA footprint |

> **iOS / Safari note (future only):** Android + Chrome support OGG Vorbis natively. Only if you later ship to iOS or want foreground chime support on Safari, convert the same master to a single `public/assets/audio/notification.m4a` (AAC) fallback — not needed for Android or Chrome.

---

## 4. Final Asset Sourcing Checklist (`1` File!)

- [x] Prepare and master **`notification.ogg`** (transcoded from uploaded `uploaded_media_1797950047285.mp3` via `ffmpeg`: OGG Vorbis, mono, `48 kHz`, `0.48 s`, `−15 LUFS`, peak `−1.0 dBFS`, **`6,952 bytes`**).
- [x] Place it at **`android/app/src/main/res/raw/notification.ogg`** (`R.raw.notification`, verified `android.resource://com.aryan.weathernow/2131558400` on `LAVA LT4901`).
- [ ] *(Optional — only if foreground in-app Web/Chrome chime is wanted)* Place the identical copy at **`public/assets/audio/notification.ogg`** and add `ogg` to the lazy asset group in `ngsw-config.json`.
- [ ] Record source/license note in `README.md` or `CREDITS.md` before publishing to Google Play.
- [ ] Manually listen on `LAVA LT4901` speaker via Settings → **"Send sample notification"**.

**Total custom audio files to maintain:** **`1`** (`notification.ogg`).
