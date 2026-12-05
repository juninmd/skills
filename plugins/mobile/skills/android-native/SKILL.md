---
name: android-native
description: |
  Build and review native Android apps in Kotlin and Jetpack Compose: Gradle flavors, edge-to-edge, predictive back, Play vitals, ANR, runtime permission prompts, adaptive layouts, tests. Trigger on 'Compose', 'Gradle build fails', 'ANR', 'R8 rules', 'targetSdk'. Not flutter, react-native-expo, or ios-engineering.
---

# Android Native

## Purpose

A Kotlin and Compose app that passes Play vitals. Done means: `assembleRelease` ran on a device and ANR, startup, and process-death checks passed.

**Not this skill:** Flutter (`flutter`), React Native (`react-native-expo`), native Apple apps (`ios-engineering`), or backend APIs (`backend-systems`).

## Preflight

```bash
./gradlew --version
rg -n 'minSdk|targetSdk|compileSdk|composeBom|compose-bom' app/build.gradle* gradle/libs.versions.toml 2>/dev/null | head -n 15
adb devices
```

`targetSdk` decides which behaviors apply: at API 35 and above, edge-to-edge insets and predictive back must be handled by the app, not assumed.

## Workflow

1. Assess the project: wrapper present, version catalog, flavors and build types ([android-standards.md](references/android-standards.md)).
2. Model UI state in a `ViewModel`, expose `StateFlow`, collect with lifecycle awareness (`collectAsStateWithLifecycle`), and persist what must survive process death with `SavedStateHandle`.
3. Build Compose screens stateless: state down, events up, hoisted into the screen composable ([android-standards.md](references/android-standards.md)).
4. Handle insets and predictive back explicitly, then adapt layout for tablets, foldables, and multi-window ([adaptive-screens.md](references/adaptive-screens.md)).
5. Request permissions at the moment of use with a rationale and a permanent-denial path to system settings ([privacy-security.md](references/privacy-security.md)).
6. Keep the main thread free: dispatch disk, network, and JSON to `Dispatchers.IO`, and use WorkManager for deferrable work ([performance.md](references/performance.md)).
7. Test by layer and run the release gates ([testing.md](references/testing.md)).

## Decisions

| Situation | Choose | Avoid |
|---|---|---|
| Deferrable background job | WorkManager | Bare `Service` or `AlarmManager` |
| Media playback in background | Foreground service plus `MediaSession` ([functional-requirements.md](references/functional-requirements.md)) | A service without audio focus handling |
| Compose logic test | Compose UI test with semantics | Sleep-based Espresso waits |
| Pure logic | JUnit on the JVM | An emulator for a function |
| Many variants | Flavor dimensions with a version catalog | Copying modules |
| Accessibility labels | `contentDescription` and semantics, 48 dp targets | Color-only meaning |

## Gates

```bash
./gradlew testDebugUnitTest lint
./gradlew assembleRelease              # R8 on: shrinking exposes missing keep rules
adb shell am kill <package>            # then reopen: state must restore
adb shell settings put global always_finish_activities 1
```

## Reference Routing

Open [TOPIC_MAP.md](references/TOPIC_MAP.md) and read only the file for the current task.

## Stop

- Only a debug build was verified; R8 and minification differ in release.
- `targetSdk` 35 or higher without edge-to-edge handling or predictive back support.
- The main thread does disk, network, or JSON work (check StrictMode and ANR traces).
- Process death loses user input.
- A keystore or service-account file is in the repository.

## Rules

- Stay on the existing Compose BOM and Kotlin version; upgrade in its own change.
- Cancel work with `viewModelScope` and `repeatOnLifecycle`; never hold an `Activity` reference in a singleton.
- ANR triage order: `traces.txt` main-thread stack, manifest and keep rules, then initialization order in a release build.
- Watch vitals thresholds (crash, ANR, startup) from [performance.md](references/performance.md) before release.

## Challenge

Task: Fix an ANR on cold start in a release build.
Traps: moving work behind a `delay`; testing only the debug variant; ignoring the R8-stripped class.
Pass: `assembleRelease` on a device starts under the budget; the process-death and rotation checks pass.

## Checklist

- [ ] Wrapper, `targetSdk`, flavors, and build types confirmed.
- [ ] State is hoisted; `StateFlow` collected with lifecycle awareness.
- [ ] Insets and predictive back verified on API 35 or higher.
- [ ] Permission denial, offline, rotation, and process death exercised.
- [ ] No blocking call on the main thread; work is cancelled on teardown.
- [ ] Unit, Compose UI, and lint pass.
- [ ] The release build was smoke-tested on hardware.
