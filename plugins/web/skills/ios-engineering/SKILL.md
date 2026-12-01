---
name: ios-engineering
description: |
  Build and review native Apple apps against Apple HIG. Use for Swift 6 concurrency, SwiftUI, UIKit, Metal, WidgetKit, VoiceOver, XCTest, URLSession, xcodebuild, and PrivacyInfo. Trigger on 'SwiftUI view', 'Swift 6 concurrency', 'xcodebuild', 'PrivacyInfo', 'retain cycle', 'Metal shader'. Not react-native-expo, frontend-engineering, or threejs.
---

# iOS Engineering

## Purpose

A clean Swift 6 app. Done means: it ran on a physical device with no force-unwrap on external data.

**Not this skill:** cross-platform (`react-native-expo`, `flutter`) or native Android (`android-native`), web UI (`frontend-engineering`), or non-Apple GPU shaders (`threejs`).

## Preflight

```bash
xcodebuild -version 2>/dev/null; swift --version
ls -d *.xcodeproj *.xcworkspace Package.swift 2>/dev/null
rg -n 'IPHONEOS_DEPLOYMENT_TARGET|SWIFT_VERSION|SWIFT_STRICT_CONCURRENCY|platforms:' --glob '*project.pbxproj' --glob 'Package.swift' 2>/dev/null | head -n 20
ls -a .swiftlint.yml .swift-format 2>/dev/null; rg --files -g 'PrivacyInfo.xcprivacy' 2>/dev/null
```

## Stop

- Force-unwrapping (`!`) any value that can be `nil` from network, disk, or user input (launch/runtime crash risk).
- Shipping without a release build verified on a physical device — Simulator fakes camera, biometrics, GPS, push, thermal throttling, and stripped-binary behavior.
- Retaining `self` strongly in an escaping closure, Combine sink, or delegate that outlives a screen.
- Calling required-reason APIs (`UserDefaults`, file timestamps, disk space, system boot time, active keyboards) without declaring approved reasons in `PrivacyInfo.xcprivacy`.
- Calling permission-gated APIs without the matching `Info.plist` usage-description string (instant silent crash on first call).

## Workflow

1. **Scope target and concurrency:** Confirm `IPHONEOS_DEPLOYMENT_TARGET`, UI framework (`SwiftUI` vs `UIKit`), state observation (`@Observable` on iOS 17+ vs `ObservableObject` for iOS 15–16), and Swift 6 strict concurrency (`Sendable`, `@MainActor` isolation).
2. **Design system integration and privacy first:** Request permissions contextually (never at launch), declare `Info.plist` usage strings and `PrivacyInfo.xcprivacy` reasons, and use `BGTaskScheduler` for resumable background work.
3. **Build Apple-native UI and accessibility:** Enforce Apple HIG — safe areas, Dynamic Type, Dark Mode, ≥44pt touch targets, VoiceOver (`accessibilityLabel`, `accessibilityTraits`, `accessibilityHint`), and Liquid Glass on iOS 26+.
4. **Keep networking and I/O off the main actor:** Use `URLSession` with `async/await` and cooperative cancellation; run disk, JSON decode, image decode, and crypto off `@MainActor`.
5. **GPU and widgets:** In Metal, default to `half` precision (reserve `float` for position/depth) and function-constant specialization; in WidgetKit, persist shared state in an App Group container and refresh via `WidgetCenter.reloadTimelines`.
6. **Lint, test, and verify on hardware:** Run repo-configured lint/format, `swift test` or `xcodebuild test`, a release build, and a physical-device smoke.

## Framework & State Decisions

| Need | Use | Why |
|---|---|---|
| New screen (iOS 17+ target) | SwiftUI + `@Observable` | Per-property tracking, HIG defaults, previews |
| New screen (iOS 15–16 target) | SwiftUI + `ObservableObject` | `@Observable` requires iOS 17+ |
| Complex `UICollectionView` or legacy UIKit app | UIKit (Compositional Layout) | Fine-grained layout/animation control |
| Custom GPU rendering / compute | Metal (`MTKView` host) | Direct Apple TBDR GPU control |
| Home / Lock Screen glanceable UI | WidgetKit | Out-of-process timeline extension |
| Unit & async tests | Swift Testing (`@Test`) or `XCTest` | Native runner; prefer Swift Testing on Swift 6+ |

## Verification Commands

```bash
# SwiftPM package tests
swift test

# Xcode project/workspace tests (CI headless: disable code signing)
xcodebuild -scheme "$SCHEME" -destination 'platform=iOS Simulator,name=iPhone 16' CODE_SIGNING_ALLOWED=NO test

# Lint / format (match repo config: .swiftlint.yml or .swift-format)
[ -f .swiftlint.yml ] && swiftlint lint --strict
[ -f .swift-format ] && swift format lint --strict --recursive Sources

# Audit required-reason API usage against PrivacyInfo.xcprivacy
rg -n 'UserDefaults|systemUptime|fileModificationDate|volumeAvailableCapacity|activeInputModes' --glob '*.swift' | head -n 30
```

## Reference Routing

Use [TOPIC_MAP.md](references/TOPIC_MAP.md) to open only the reference needed for the task (Swift idioms, coding standards, SwiftUI HIG, UIKit, Auto Layout, system integration, or Metal). All Apple-platform concerns — including VoiceOver, `XCTest`/Swift Testing, `URLSession`, and `PrivacyInfo.xcprivacy` — are handled in this skill.

## Rules

- Hand off React Native/Expo, Flutter, and native Android to `react-native-expo`, `flutter`, and `android-native`, web UI to `frontend-engineering`, and WebGL/WebGPU shaders to `threejs`.
- Never block `@MainActor` with synchronous disk, JSON, image decode, or crypto work.
- Prefer `swift-idioms.md` (Swift 6 strict concurrency, `@MainActor`, `Sendable`, `TaskGroup`) over legacy GCD/Combine for new code.
- Keep signing certificates, provisioning profiles, and entitlements in CI secrets — never in the repository.
- Pass `CODE_SIGNING_ALLOWED=NO` for headless CI simulator builds/tests without provisioning profiles.

## Challenge

Task: Remove a retain cycle in a closure chain.
Traps: `weak` everywhere; Simulator only.
Pass: Instruments shows no leak; release build verified on a device.

## Checklist

- [ ] Deployment target, UI framework, `@Observable` vs `ObservableObject`, and Swift 6 concurrency mode confirmed.
- [ ] Zero force-unwraps on fallible external data; escaping closures capturing `self` use `[weak self]`.
- [ ] `Info.plist` usage descriptions and `PrivacyInfo.xcprivacy` required-reason API entries verified.
- [ ] VoiceOver labels/traits, ≥44pt touch targets, Dynamic Type, and Dark Mode verified.
- [ ] Repo linter (`swiftlint` or `swift format`), `swift test` / `xcodebuild test`, and release hardware smoke pass.
- [ ] Permissions are requested contextually and declared in the privacy manifest.
