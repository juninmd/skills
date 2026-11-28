# React Native and Expo Standards

Setup procedures and best practices for high-performance cross-platform development.

## 1. Project Initialization
```bash
# 1. Create app
npx create-expo-app@latest my-app --template blank-typescript
cd my-app

# 2. Install core deps
npx expo install expo-router react-native-safe-area-context react-native-screens expo-image react-native-reanimated react-native-gesture-handler
```

## 2. Project Setup Checklist
- [ ] Configure `tsconfig.json` path aliases.
- [ ] Set `EXPO_PUBLIC_API_URL` environment variables.
- [ ] Ensure `GestureHandlerRootView` is in the root layout.
- [ ] Use `contentInsetAdjustmentBehavior="automatic"` for all scroll views.

## 3. Shipping Checklist
- [ ] Profile in `--profile` mode; fix frames > 16ms.
- [ ] Analyze bundle size; remove barrel imports.
- [ ] Enable R8 for Android release builds.
- [ ] Implement Unit and Maestro E2E tests for critical flows.

## 4. Component Preferences

| Purpose | Use | Instead of |
|---------|-----|------------|
| Lists | `FlashList` + `memo` items | `FlatList` |
| Images | `expo-image` | RN `<Image>` |
| Press | `Pressable` | `TouchableOpacity` |
| Animations | `Reanimated 4` (New Architecture) | RN `Animated` |
| Gestures | `Gesture Handler` | `PanResponder` |

## 5. State Management Strategy
- **Local:** `useState` / `useReducer`.
- **Global:** **Zustand** or **Jotai**.
- **Server:** **React Query** (TanStack).
- **Forms:** **React Hook Form** + **Zod**.

## 6. Performance and Animation Rules
- **Animations:** Only animate `transform` and `opacity` to ensure GPU acceleration. Target < 16ms per frame.
- **Lists:** Use `FlashList` for lists with > 20 items. For `FlatList`, set `initialNumToRender={10}` and `windowSize={5}`.
- **Imports:** Always import directly from source; avoid barrel files to prevent bundle bloat.
- **Rendering:** Use `{count > 0 && <Text />}` to avoid rendering "0" unexpectedly. Memoize callbacks and expensive calculations (`React.memo`, `useMemo`, `useCallback`) especially in lists.
- **Images:** Prefer `expo-image` for aggressive caching, blurhash, and memory-safe decoding over the default `<Image>`.

## 7. Platform Nuances & Resilience
- **Platform Specifics:** Apply OS-specific adjustments with `Platform.select({ ios: ..., android: ... })` to respect each OS convention (e.g., hardware back button on Android, swipe back on iOS).
- **Safe Areas:** Ensure UI components are responsive and handle different screen sizes safely (e.g., using `SafeAreaView` to avoid notches and home indicators).
- **Offline Support:** Always handle network unavailability via `NetInfo`. The app MUST NOT crash offline — implement graceful degradation or offline cache.
