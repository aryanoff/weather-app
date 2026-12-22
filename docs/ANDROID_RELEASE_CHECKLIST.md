# Weather Now — Final Android Release Checklist

**App:** Weather Now (`com.aryan.weathernow`)
**Final Debug APK:** `android/app/build/outputs/apk/debug/app-debug.apk` (`16,144,009` bytes, SHA-256 `4A05068D87DBF7703AFDC38B0DC44ECE9889408527D4DE50A23132438301815C`)
**Release Readiness:** **CONDITIONAL PASS for Debug/Internal QA — NOT yet ready for Play Store submission** until manual audio/dialog checks and release signing are completed.

---

## VERIFIED
- [x] Angular `tsc --noEmit -p tsconfig.app.json` (`0`), production `npm run build` (`0`), `npx cap sync android` (`0`), Gradle `assembleDebug` (`0`).
- [x] Full Angular unit test suite: **`28/28` test files, `57/57` tests PASS** (`FULL_TEST_EXIT=0`).
- [x] Clean uninstall/install on `LAVA LT4901` (Android 15); live WebView dashboard rendered (`SW_TARGETS: 0`, `swRegs: []`, `ngswCaches: []`, `ERRORS: []`, `FAILED_REQS: []`).
- [x] All 7 lazy routes (`/`, `/forecast`, `/statistics`, `/locations`, `/air-quality`, `/settings`, 404 Otter) verified on tablet.
- [x] Original Weather Now adaptive icon, circular mask (`qa_home.png`), round/monochrome XMLs, and zero Gemini watermark.
- [x] Portrait Light, Portrait Dark, and true Landscape `1340×800` screenshots visually verified on `LAVA LT4901`.
- [x] All 6 notification channels (`weather_*_v1`) registered in `MainActivity.java` with `USAGE_NOTIFICATION` & single shared `notification.ogg` (`6,952 B`).
- [x] `isExactNotification: false` fix verified live: sample notification `id=1099` posted on `weather_daily_v1` with zero `REQUEST_SCHEDULE_EXACT_ALARM` redirect; 2 alarms active in `dumpsys alarm`.
- [x] Permission states (`prompt`, approximate-only, precise, GPS disabled) verified via plugin calls.
- [x] Scroll jank measured (`gfxinfo`: `223` frames, `3.59%` janky, `p50: 26 ms`, `p95: 44 ms`).
- [x] Local web/Chrome regression verified (`ngsw-worker.js` active on web, zero JS errors, Android toggles hidden, branding untouched).

## PARTIALLY VERIFIED
- [ ] Cold start improved on steady-state live renderer (`2,755 ms` → `1,765–2,244 ms`), single post-revoke run hit `2,790 ms`; memory (`353–358 MB` PSS) reflects full live WebView + plugins.
- [ ] Offline banner verified via CDP emulation + `offline` event (not physical airplane mode).
- [ ] Light/Dark Android 12+ splash resources & monochrome icon compiled cleanly; Dark splash & OS themed-icon launcher toggle not visually captured.

## UNVERIFIED / MANUAL & RELEASE BLOCKERS
- [ ] Manually listen to **`notification.ogg`** chime & feel vibration patterns on `LAVA LT4901` speaker/motor.
- [ ] Manually test **`SystemSoundPlugin`** clicks & verify Android **Touch Sounds** toggle mutes/restores them cleanly (zero WebView double-click).
- [ ] Manually tap **"Use my location"** (grant precise/approximate, deny, GPS off, outdoor fix) and Settings **"Send sample notification"** (tap-to-open route).
- [ ] Verify live **Vercel deployment** after committing & pushing current local changes (not pushed yet).
- [ ] Review/strip `SCHEDULE_EXACT_ALARM` from merged release manifest if not declaring exact alarms on Google Play.
- [ ] Create release upload keystore, sign `bundleRelease` with R8/ProGuard (`minifyEnabled true`), and verify ProGuard keep rules for Capacitor plugins.
- [ ] Record audio license/attribution note for `notification.ogg` in `README.md` / `CREDITS.md`.
- [ ] Live closed-app severe-weather push still requires backend + FCM (`google-services.json`).
- [ ] Trim non-fatal Angular budgets (`578.82 kB` initial, 6 SCSS files > `4 kB`) in a follow-up cleanup pass if desired.
