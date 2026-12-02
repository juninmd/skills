# Electron Main Process Architecture

Guidelines for building a secure and scalable Main Process.

## 1. Three-Layer Architecture
- **Main Process (Node.js):** Browser & Window Management, Services, IPC Handlers.
- **Renderer Process (UI):** Components, Services, State Management.
- **Native Integration:** OS-specific integration (shell, AppleScript, system APIs).

## 2. Main Process Principles
- **Separation of Concerns:** Keep window management, business logic (services), and IPC routing separate.
- **Dependency Injection:** Use tools like InversifyJS or TypeDI for service management.
- **IPC Delegation:** IPC handlers should only delegate to services, never contain business logic.

## 3. Window Management
Create every `BrowserWindow` in the main process with the baseline `webPreferences` in [security.md](security.md); keep window, tray, and menu lifecycle out of IPC handlers.

## 4. App Lifecycle
Handle `uncaughtException` and `unhandledRejection` at the process level for resilience.
