---
name: react-native-expo
description: |
  Build and review React Native apps on Expo: Expo Router navigation, permissions, EAS builds, Reanimated 4, FlashList, expo-image, offline state. Trigger on 'React Native', 'Expo Router', 'EAS build', 'Reanimated worklet', 'expo-doctor'. Not flutter, android-native, or ios-engineering.
---

# React Native and Expo

## Purpose

An Expo app that survives the OS. Done means: a release build ran on a physical device through the state matrix.

**Not this skill:** Flutter (`flutter`), Kotlin or Compose (`android-native`), native Swift (`ios-engineering`), web UI (`frontend-engineering`), or backend APIs (`backend-systems`).

## Preflight

```bash
npx expo-doctor                                              # SDK, native module, and config drift
rg -n '"expo"|"react-native"|"react-native-reanimated"|newArchEnabled' package.json app.json app.config.* 2>/dev/null | head -n 12
adb devices                                                  # physical Android attached? (iOS: xcrun xctrace list devices)
```

Read the Expo SDK and React Native versions first: Reanimated 4 needs the New Architecture, and legacy Reanimated 3 or Fabric-broken native modules fail only in release builds.

## Workflow

1. Confirm SDK, New Architecture, and the dev-build versus Expo Go split. Any custom native module means a development build, not Expo Go ([engineering.md](references/engineering.md)).
2. Lay out routes with Expo Router: one `_layout.tsx` per navigator, groups `(tabs)` and `(auth)` for structure, and typed links ([navigation.md](references/navigation.md)).
3. Split state by kind: `useState` for local, Zustand or Jotai for shared, TanStack Query for server data, React Hook Form with Zod for forms ([state-management.md](references/state-management.md)).
4. Pick components by the preference table: `FlashList` with memoized rows, `expo-image`, `Pressable`, Reanimated 4, Gesture Handler ([components.md](references/components.md)).
5. Animate on the UI thread only: `transform` and `opacity` through worklets, springs for gesture handoff, and a reduced-motion path ([react-native-motion.md](references/react-native-motion.md)).
6. Request device capabilities through the Expo module, handle permanent denial by deep-linking to settings ([native-capabilities.md](references/native-capabilities.md)).
7. Verify the state matrix below on a release build, then run the gates.

## Decisions

| Situation | Choose | Avoid |
|---|---|---|
| List over ~20 rows | `FlashList` with stable `keyExtractor` and `memo` rows | `FlatList` with inline lambdas |
| Remote image | `expo-image` with `placeholder` blurhash | RN `<Image>` |
| Server data | TanStack Query with `staleTime` set | `useEffect` plus `fetch` plus local state |
| Secrets and tokens | `expo-secure-store` | `AsyncStorage` |
| Many imports from one package | Direct path imports | Barrel files that bloat the bundle |
| Native module absent from Expo Go | Development build via EAS | Ejecting without a reason |

## State matrix

| State | Trigger | Must do |
|---|---|---|
| Offline | Airplane mode | Queue or degrade through `NetInfo`; never spin forever |
| Background to foreground | App switch, call | Keep form input |
| Permission permanently denied | "Don't ask again" | Stop prompting; open system settings |
| Android process death | `adb shell am kill <package>` | Restore from persisted store |
| Cold-start deep link | Notification or URL | Rebuild the full back stack |
| Rotation, foldable, split-screen | Resize | Keep state; recompute insets |

## Gates

```bash
npx tsc --noEmit && npx jest --ci
npx eas build --profile preview --platform android   # release-like build, minified Hermes bundle
npx maestro test .maestro/                            # critical flows on the built app
```

## Reference Routing

Open [TOPIC_MAP.md](references/TOPIC_MAP.md) and read only the file for the current task.

## Stop

- Only a debug build or an emulator was verified: camera, biometrics, push, and Hermes or R8 minification need hardware.
- `expo-doctor` reports a mismatch that was silenced instead of fixed.
- Process death or offline loses user input.
- A signing key or `google-services` secret is committed.

## Rules

- Import from source paths; enable R8 shrinking for Android release.
- Clean up listeners, timers, and subscriptions in `useEffect` return functions.
- Render `count > 0 && <Text/>`, never `count && <Text/>` (renders `0`).
- Keep `GestureHandlerRootView` in the root layout and use safe-area insets, not fixed padding.
- Hand frame-level profiling to `performance-engineering`, store signing to CI secrets.

## Challenge

Task: Make a long feed scroll at 60 fps and survive airplane mode and process death.
Traps: `FlatList` with inline `renderItem`; animating `width`; `AsyncStorage` for the token; testing only on Expo Go.
Pass: Release build on a device shows no dropped frames in a 30-second scroll; offline and kill/restore keep input.

## Checklist

- [ ] `npx expo-doctor` clean; SDK and New Architecture state recorded.
- [ ] Routes use Expo Router layouts and typed links; deep links rebuild the back stack.
- [ ] Each state kind has one owner (local, shared, server, form).
- [ ] Lists use `FlashList` with memoized rows; images use `expo-image`.
- [ ] Animations run on the UI thread and honor reduced motion.
- [ ] Permission denial and offline paths exercised on hardware.
- [ ] `tsc`, `jest`, release build, and Maestro flows pass.
