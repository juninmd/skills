# Flutter Standards

Best practices, patterns, and verification checklists for building modern, high-performance Flutter applications.

Read this for the end-of-task sweep. Each rule is owned by one file:

- Widget optimization, `const`, keys, and slivers: [widget-patterns.md](widget-patterns.md).
- State management, immutability, `select()`, and preferring `ConsumerWidget` over `StatefulWidget` for state access: [state-management.md](state-management.md).
- Frame budget, `RepaintBoundary`, and isolates: [performance.md](performance.md); the frame target and the 8pt grid (8, 16, 24, 32) are Rules in [SKILL.md](../SKILL.md).

## Implementation Checklist

### Widgets
- [ ] `const` constructors on all static widgets.
- [ ] Proper `Key` usage on list items.
- [ ] Reusable widgets extracted to separate files.

### State
- [ ] Immutable state objects enforced.
- [ ] Granular rebuilds using `select()`.
- [ ] Loading and error states handled in UI.

### Navigation & Networking
- [ ] GoRouter with typed routes and auth guards.
- [ ] Deep linking support configured.
- [ ] Dio/Networking with global error interceptors.

### Testing
- [ ] Unit tests for business logic (Bloc/Notifiers).
- [ ] Widget tests for UI components.
- [ ] Integration tests for critical user flows.
