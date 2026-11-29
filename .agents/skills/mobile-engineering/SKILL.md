---
name: mobile-engineering
description: |
  Build and review cross-platform and Android mobile apps. Use for React Native, Expo, Flutter, Compose, Gradle, EAS builds, Reanimated, offline state, and ANR fixes. Trigger on 'React Native', 'Expo Router', 'Flutter layout', 'Compose', 'Gradle', 'EAS build', 'Reanimated', 'ANR'. Not ios-engineering, frontend-engineering, or backend-systems.
---

# Mobile Engineering

## Purpose

A cross-platform app that works offline. Done means: a release build ran on hardware.

**Not this skill:** native Apple-platform Swift/SwiftUI/UIKit/Metal/WidgetKit (`ios-engineering`), web UI (`frontend-engineering`), or backend APIs (`backend-systems`).

## Stack Routing

| Stack | Preflight / Doctor | Test & Release Verification |
|---|---|---|
| Expo / React Native | `npx expo-doctor` | `npx tsc --noEmit && npx jest && npx eas build --profile preview` |
| Flutter (3.27+ / Impeller) | `flutter doctor` | `flutter analyze && flutter test && flutter build apk --release` |
| Native Android (Kotlin / Compose) | `./gradlew --version` | `./gradlew testDebugUnitTest lint assembleRelease` |

## Preflight

```bash
adb devices                                                  # physical Android hardware attached?
rg -n 'minSdk|targetSdk|compileSdk' android/ app/ 2>/dev/null | head -n 15
ls app.json app.config.* pubspec.yaml build.gradle.kts 2>/dev/null
```

Minimum and target SDK versions decide which APIs and OS behaviors apply (Android 15/16 enforces edge-to-edge and predictive back).

## Stop

- A capability the emulator fakes — camera, biometrics, GPS, push, thermal throttling, or R8/Hermes release minification — is untested on hardware.
- Only a debug build was verified. Build release (`assembleRelease` / `flutter build --release` / EAS release profile) and smoke-test on a device before shipping.
- Process death loses user input (`adb shell am kill <package>`). Fix state restoration before shipping.
- Android `targetSdk >= 35` (Android 15/16) ships without edge-to-edge inset handling (`WindowInsets` / `SafeAreaView`) or predictive back support.
- React Native ships on New Architecture with incompatible legacy Reanimated 3 / Fabric-broken native modules without verifying `npx expo-doctor`.

## Workflow

1. **Identify stack and constraints:** Confirm framework/version (Expo SDK, RN New Architecture + Reanimated 4, Flutter Impeller, or Compose), `minSdk`/`targetSdk`, state/navigation, and build variants.
2. **Design resilience before UI:** Define lifecycle, permissions (including permanent denial), offline queue/cache, cold-start deep links, TalkBack/accessibility, and edge-to-edge insets.
3. **Keep the UI thread unblocked:** Offload disk, JSON, image decode, and crypto to background dispatchers/isolates/worklets; make cancellation and retry explicit to prevent ANRs.
4. **Verify the state matrix:** Test offline, background/foreground, rotation/foldables, cold-start deep links, and Android process death.
5. **Run analyzer, tests, release build, and hardware smoke:** Execute the Stack Routing commands above and verify on a physical device.

## The State Matrix

Mobile has states web does not because the OS kills, rotates, revokes, and disconnects:

| State | Trigger | Must do |
|---|---|---|
| Loading / empty / error | Normal | Show clear, recoverable UI |
| Permission permanently denied | "Don't ask again" | Stop prompting; deep-link to system app settings |
| Offline | Airplane mode, dead zone | Queue mutations or degrade gracefully; never spin forever |
| Background to foreground | App switch, incoming call | Resume without losing form input |
| Process death | OS reclaims memory | Restore from saved state (`SavedStateHandle`, persisted store) |
| Rotation / foldable / split-screen | Device resize | Preserve state and adapt layout/insets |
| Cold-start deep link | Notification or external URI | Restore the full back stack, not only the leaf screen |

```bash
# Simulate Android process death
adb shell am kill <package>
adb shell settings put global always_finish_activities 1
```

## Crash & ANR Triage Order

1. Inspect the stack trace / ANR `traces.txt` (main-thread lock, strict-mode disk/network hit, or native JNI crash).
2. Check declared manifest permissions, ProGuard/R8 keep rules, and native module autolinking (especially under RN New Architecture).
3. Verify initialization order and release-only stripping differences on a physical device.

## Reference Routing

Open [TOPIC_MAP.md](references/TOPIC_MAP.md) to pick the exact platform and concern reference. Skip files for stacks the task does not touch.

## Rules

- Hand off native Swift/SwiftUI/UIKit/Metal to `ios-engineering`, web UI to `frontend-engineering`, backend APIs to `backend-systems`, and deep profiling methodology to `performance-engineering`.
- Never block the main/UI thread: move disk, JSON, image decode, and crypto off it to stay inside the 16ms frame budget and avoid Android ANRs.
- Cancel subscriptions, listeners, timers, and coroutines/streams on screen teardown (`viewModelScope`, `useEffect` cleanup, `dispose()`) so screens do not leak.
- Use platform scheduled-work APIs (`WorkManager`, Expo background tasks) for background jobs and make work resumable across process death.
- Watch binary size per dependency (native `.so` ABIs, uncompressed assets, barrel imports); enable R8 shrinking on Android release builds.
- Keep signing keystores, service accounts, and release secrets in CI — never in the repository.

## Challenge

Task: Fix an ANR on cold start.
Traps: Moving work to a timer; checking only the emulator.
Pass: Release build; offline, background, and process-death matrix.

## Checklist

- [ ] Stack, `minSdk`/`targetSdk`, and build variants confirmed; edge-to-edge and predictive back checked on Android 15/16.
- [ ] Every row of the state matrix verified, including Android process death.
- [ ] Main/UI thread free of blocking work; listeners/coroutines disposed on teardown.
- [ ] Cold-start deep links restore the full navigation back stack.
- [ ] Binary size, R8 rules, and permission/settings fallback verified.
- [ ] Stack linter/analyzer, tests, release build, and physical-device smoke pass.
