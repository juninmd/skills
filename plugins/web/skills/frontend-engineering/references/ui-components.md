# UI Components: Stack, Flow, and Composition

Consolidated guidance for building reusable web components. Replaces the former `ui-flow.md`, `ui-best-practices.md`, `ui-design-guidelines.md`, and the shadcn `BEST_PRACTICES.md`.

Accessibility rules are not repeated here — use the [accessibility](accessibility.md) skill. Runtime and bundle cost belong to `performance-engineering`. Visual system decisions (type scale, palette, motion durations) belong to [frontend-design](frontend-design.md).

## 1. Stack Selection
- Preserve the repository framework, bundler, styling system, package manager, and test runner.
- For a new project, verify maintained versions and choose the smallest stack that meets the browser and deployment requirements.
- Add a component catalog or design-system tooling only when multiple consumers justify it.

## 2. Component Development Flow
1. **Requirements** — review the spec for every state (hover, active, disabled, loading, empty, error, selected, optimistic) and the constraints the component must survive (viewport sizes, the workflows and screens it appears in). Define the props contract before writing markup.
2. **Implementation** — semantic HTML first, responsive styles, interaction logic in hooks, strict separation between rendering and orchestration.
3. **Validation** — unit and interaction tests (Vitest/Testing Library), visual check in Storybook where the repo has one, keyboard pass.
4. **Documentation** — document props and give a usage example per meaningful state.

## 3. Core Principles
- **Atomic composition:** build atoms before molecules and organisms; prefer composition over deep prop drilling.
- **Thin components:** business logic lives in `domain/`, services, or hooks — never inline in a component.
- **Isolation:** components are self-contained and free of module-level side effects.
- **Naming:** kebab-case files, `PascalCase` components, `use*` hooks.
- **Props:** strict TypeScript interfaces for every component contract. No `any`, no untyped spread onto DOM nodes.

## 4. Styling
- No inline `style={{ ... }}` blocks. Use the repository's system: utility classes, CSS Modules, or CSS-in-JS — one of them, not three.
- Responsive by default: relative units (`rem`, `em`, `ch`) and mobile-first breakpoints.
- Consume design tokens (custom properties or theme config); do not hard-code hex values or magic pixel numbers in components.
- Domain-appropriate visual cues over decorative-only elements.

**Container queries vs. media queries** — a media query answers "how big is the viewport"; a container query answers "how big is the space this component was given," which is what a reusable card, sidebar widget, or dashboard tile actually needs, since the same component renders at different widths depending on where it is placed.

| Need | Use |
|---|---|
| Page-level layout: nav collapse, column count for the whole page | media query |
| A component adapts to its own slot (card in a sidebar vs. a full-width grid) | container query — `container-type: inline-size` on the parent, `@container` on the rule |
| Print, orientation, `prefers-*` user settings | media query only — containers cannot query those |
| A component ships to consumers who nest it anywhere | container query, so the component owns its own breakpoints instead of the page dictating them |

```css
.card-slot { container-type: inline-size; container-name: card; }

@container card (min-width: 400px) {
  .card { grid-template-columns: auto 1fr; }
}
```

Container queries do not replace media queries — a component still needs a page-level layout to sit inside.

## 5. shadcn/ui
- Do not modify files under `components/ui/` directly — wrap them.
- Compose, do not fork. Extend through props and slots.
- Use the CLI (`npx shadcn add <component>`); it resolves Radix peer dependencies for you.
- Merge classes with the `cn()` utility so consumer overrides win.

### shadcn troubleshooting
- **Module not found** — check the `@/*` path alias in `tsconfig.json` and the `aliases` block in `components.json`.
- **Styles not applying** — confirm `globals.css` is imported at the root and that the Tailwind content/source globs cover the component directory.
- **Type errors after add** — install the Radix peer dependencies and confirm the `@types/react` major matches the installed React.

## 6. Discovering Libraries
When the repository has no library for a need (date picker, data table, chart, animation, command menu), browse the [Dev Design Library](https://devdesignlibrary.com/) aggregator for candidates before hand-rolling. It is a directory, not an endorsement: shortlist two or three, then check maintenance, bundle size, accessibility, and license per `stack-selection` before adding one. Do not add a second component stack for it.
