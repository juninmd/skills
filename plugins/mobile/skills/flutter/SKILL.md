---
name: flutter
description: |
  Build and review Flutter apps: widget rebuild cost, Riverpod or Bloc state, GoRouter, Dio networking, ARB localization, Impeller jank. Trigger on 'Flutter layout', 'Riverpod provider', 'GoRouter', 'Flutter jank', 'flutter analyze'. Not react-native-expo or android-native.
---

# Flutter

## Purpose

A Flutter app with predictable rebuilds. Done means: `flutter analyze` is clean and a release build held 60 fps on a device in profile mode.

**Not this skill:** React Native (`react-native-expo`), Kotlin or Compose and Play vitals (`android-native`), native Swift (`ios-engineering`), or backend APIs (`backend-systems`).

## Preflight

```bash
flutter doctor -v | head -n 25
rg -n 'flutter_riverpod|flutter_bloc|go_router|dio|intl' pubspec.yaml
flutter pub outdated --no-dev-dependencies | head -n 15
```

Keep the existing state library; never mix Riverpod and Bloc for the same feature.

## Workflow

1. Structure by feature (`lib/features/<name>/{data,domain,presentation}`), not by layer ([project-structure.md](references/project-structure.md)).
2. Choose state: Riverpod for dependency injection and simple or derived state, Bloc or Cubit for event-driven flows such as auth and wizards ([state-management.md](references/state-management.md)).
3. Build widgets for cheap rebuilds: `const` constructors, small extracted widgets, `select()` on providers, keys on dynamic lists ([widget-patterns.md](references/widget-patterns.md)).
4. Route with GoRouter: typed routes, a redirect guard for auth, shell routes for persistent bars ([navigation.md](references/navigation.md)).
5. Wrap Dio once: base options with timeouts, interceptors for auth refresh, retry, and logging, one error type for the UI ([networking.md](references/networking.md)).
6. Handle forms with `FormField` validators and a submission state ([forms.md](references/forms.md)); localize through ARB files from day one ([localization.md](references/localization.md)).
7. Profile in profile mode, fix jank, then run the gates ([performance.md](references/performance.md)).

## Decisions

| Situation | Choose | Avoid |
|---|---|---|
| Simple or computed state | Riverpod `Notifier` | `setState` across screens |
| Auth, wizard, complex events | Bloc or Cubit | Business logic inside widgets |
| Long list | `ListView.builder` or slivers | `Column` with a mapped list |
| Heavy parse or crypto | `compute()` or an isolate | Work in `build` |
| Platform difference | Adaptive widgets or a platform channel | `Platform.isX` scattered in UI |
| Animation | Implicit first; explicit when you need control | Rebuilding the whole tree per tick |

## Gates

```bash
dart format --output=none --set-exit-if-changed .
flutter analyze
flutter test
flutter run --profile        # measure on a device; debug mode is not representative
flutter build apk --release
```

## Reference Routing

Open [TOPIC_MAP.md](references/TOPIC_MAP.md) and read only the file for the current task.

## Stop

- Performance was judged in debug mode or on an emulator.
- State is mutated in place instead of replaced with a new instance.
- A `BuildContext` is used after an `await` without a `mounted` check.
- A controller, stream subscription, or timer has no `dispose()`.

## Rules

- Target under 16 ms per frame; isolate costly paint with `RepaintBoundary` only after DevTools shows the need.
- Handle loading, error, and empty states for every async value.
- Keep spacing on an 8 pt grid and read text scale and insets from `MediaQuery`.
- Hand OS-level Android concerns (Play vitals, ANR, WorkManager) to `android-native`.

## Challenge

Task: Stop a product list from janking while search results stream in.
Traps: calling `setState` on the page per keystroke; building the list in a `Column`; judging jank in debug mode.
Pass: Profile-mode DevTools shows no frame over 16 ms during 30 seconds of typing; rebuilds limited to the result tiles.

## Checklist

- [ ] `flutter doctor` and `pubspec.yaml` match the intended SDK and state library.
- [ ] Features are folders with data, domain, and presentation layers.
- [ ] State objects are immutable; widgets read the narrowest slice with `select`.
- [ ] Routes are typed; the auth redirect and deep links are tested.
- [ ] Dio has timeouts, one error mapping, and a tested refresh path.
- [ ] Every controller and subscription is disposed.
- [ ] `format`, `analyze`, `test`, a profile run, and a release build pass.
