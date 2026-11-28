# ios-engineering Reference Map

Read only the files needed for the current task.

| Reference | Topic / Description |
|---|---|
| [swift-idioms.md](swift-idioms.md) | Modern Swift and Swift 6 concurrency: data-race safety, `@MainActor`, `TaskGroup`, `some` vs `any`, ARC lifetime, and Swift Testing |
| [swift-coding-standards.md](swift-coding-standards.md) | Swift optional-safety, naming, protocol-oriented design, value vs reference types, concurrency, memory/retain cycles, and error-handling conventions |
| [swiftui-design-guidelines.md](swiftui-design-guidelines.md) | SwiftUI HIG layout, Dynamic Type, Dark Mode, Liquid Glass (iOS 26+), VoiceOver accessibility, navigation, forms, and loading states |
| [uikit-components.md](uikit-components.md) | UIKit screens with stack views, buttons, alerts, search controllers, and context menus |
| [layout-system.md](layout-system.md) | UIKit Auto Layout, safe areas, ≥44pt touch targets, and `UICollectionView` compositional layout |
| [system-integration.md](system-integration.md) | iOS permissions (camera/photos/location), `PrivacyInfo.xcprivacy`, `URLSession`, share sheet, app lifecycle, `BGTaskScheduler`, and haptics |
| [metal-shader.md](metal-shader.md) | Metal shaders and GPU rendering on Apple platforms (TBDR architecture, `half` precision, PBR, ray tracing, GPU profiling) |

## Reading Rule

Search headings first on large files: `rg -n "^##|^###|<term>" references/<file>.md`, then read only the relevant section. `swift-coding-standards.md` and `swiftui-design-guidelines.md` are the largest; search before reading in full.
