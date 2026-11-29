# mobile-engineering Reference Map

Read only the files needed for the current task. Native Apple-platform files (Swift, SwiftUI, UIKit, Metal, iOS system integration) live in `ios-engineering`.

| Reference | Topic / Description |
|---|---|
| [accessibility.md](accessibility.md) | Android contrast, touch-target, TalkBack, and `contentDescription`/hint conventions |
| [adaptive-screens.md](adaptive-screens.md) | Tablets, foldables, multi-window/desktop mode, and Google's adaptive quality tiers |
| [android-standards.md](android-standards.md) | Android Gradle wrapper, flavors, build variants, Kotlin style, Compose layout, edge-to-edge, and insets |
| [animations.md](animations.md) | Flutter implicit/explicit/Hero/page animations and Material Design 3 motion timing specs |
| [react-native-motion.md](react-native-motion.md) | React Native and Expo motion: UI-thread worklets, Gesture Handler velocity handoff, springs vs timing, reduced motion; recipes in [react-native-motion-recipes.md](react-native-motion-recipes.md) |
| [components.md](components.md) | Picking an Expo/RN component for images, lists, safe areas, media, and storage |
| [engineering.md](engineering.md) | Expo Router project structure, EAS builds, releases, and platform integration |
| [flutter.md](flutter.md) | Flutter best-practices sweep — Impeller/Dart 3 baselines, widget optimization, state, and performance targets |
| [forms.md](forms.md) | Flutter form patterns — `FormField`, input formatting, validation, and submission/error state |
| [functional-requirements.md](functional-requirements.md) | Android audio focus, background playback, and notification/`MediaSession` behavior |
| [localization.md](localization.md) | Flutter i18n — ARB files, `flutter_localizations`/`intl` setup, plurals, and RTL |
| [native-capabilities.md](native-capabilities.md) | Expo/RN camera, location, notifications, haptics, biometrics, and permission hooks |
| [navigation.md](navigation.md) | Expo Router file conventions (React Native) and GoRouter navigation (Flutter) |
| [networking.md](networking.md) | Flutter networking — Dio setup, interceptors (auth/retry/logging), error handling, and caching |
| [performance.md](performance.md) | Flutter frame jank and Android vitals — startup, ANR, memory, and battery |
| [platform-specific.md](platform-specific.md) | Branching Flutter code per platform — adaptive widgets and platform channels |
| [privacy-security.md](privacy-security.md) | Android permission requests — least privilege, rationale, denied/re-prompt flow, and sensitive data handling |
| [project-structure.md](project-structure.md) | Scaffolding or reorganizing a Flutter project's feature-based folder structure |
| [react-native.md](react-native.md) | Initializing a new Expo/RN project, component preferences (Reanimated 4, `expo-image`), and shipping checklist |
| [state-management.md](state-management.md) | Choosing state — Zustand/Jotai/TanStack Query for RN, or Riverpod vs Bloc for Flutter |
| [testing.md](testing.md) | Android test layers — JUnit/Robolectric unit tests, Espresso, Compose UI tests, and Gradle managed devices |
| [widget-patterns.md](widget-patterns.md) | Structuring Flutter widgets for `const`-optimization, responsive layout, hooks, and sliver lists |

## Reading Rule

Search headings first on large files: `rg -n "^##|^###|<term>" references/<file>.md`, then read only the relevant section.
