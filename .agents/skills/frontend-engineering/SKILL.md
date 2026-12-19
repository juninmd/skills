---
name: frontend-engineering
description: |
  Build, design, and review web UIs, component systems, and responsive CSS layouts. Use for React, Next.js, Vite, Tailwind, WCAG, i18n/RTL, anti-slop styling, UI states, frontend builds, masonry. Trigger on 'build this page', 'fix the hydration error', 'make it accessible', 'this UI looks generic'. Not motion-design, web-vitals, threejs, react-native-expo, stack-selection.
---

# Frontend Engineering

## Purpose

An accessible UI that does not look templated. Done means: the production build and keyboard flow are verified.

**Not this skill:** choosing the framework or component library (`stack-selection`), 3D on a canvas (`threejs`), animation and motion (`motion-design`), field Core Web Vitals (`web-vitals`), native/cross-platform mobile (`react-native-expo`, `flutter`, `android-native`), or E2E suites (`test-engineering`).

## Preflight

```bash
cat package.json | jq '{dependencies, devDependencies, scripts}' | head -40
jq -r '.dependencies.react // .devDependencies.react // "react absent"' package.json
jq -r '.dependencies.tailwindcss // .devDependencies.tailwindcss // "tailwindcss absent"' package.json
jq -r '.dependencies.typescript // .devDependencies.typescript // "typescript absent"' package.json
ls next.config.* vite.config.* components.json tailwind.config.* 2>/dev/null
ls app/ pages/ src/ 2>/dev/null      # App Router, Pages Router, or SPA
```

Framework and router decide where data may be fetched, where state may live, and what "server component" means here. Read this before writing a line. Read the `react`, `tailwindcss`, and `typescript` versions before choosing syntax: a React 19 API (`useActionState`, `ref` as a prop, `<Context value>`) fails on React 18, and Tailwind v4's CSS-first tokens fail on v3.4.

## Workflow
1. Name the primary user task, its states, and its responsive behavior before building. Apply the [anti-slop-principles.md](references/anti-slop-principles.md) ban list and deletion pass, calibrate visual direction with [anti-slop-taste.md](references/anti-slop-taste.md) and concrete tokens with [frontend-design.md](references/frontend-design.md).
2. Keep server/client boundaries explicit: `'use client'` is a leaf decision on the smallest component that needs interactivity, because everything imported below it ships to the browser.
3. Implement loading, empty, error, disabled, overflow, and slow-network states alongside the happy path ([ui-state-design.md](references/ui-state-design.md)).
4. Keep the UI layer thin: calculations and business policy live in domain modules, services, or hooks — not in JSX.
5. Verify keyboard navigation, focus, responsive layout, clean console, tests, and the production build (dev builds hide StrictMode and minification failures).

## Reference Routing
Open a file only when its trigger matches.

| When | Open |
|---|---|
| Component work or primitives | [ui-components.md](references/ui-components.md), [shadcn-integration.md](references/shadcn-integration.md) |
| Component API design: variants, compound components, slots | [react-composition.md](references/react-composition.md) |
| React 19 Actions, Effects, or React Compiler | [react-19.md](references/react-19.md) |
| Tailwind v4 tokens, migration, class detection | [tailwind-v4.md](references/tailwind-v4.md) |
| Visual system (type scale, spacing, tokens) | [frontend-design.md](references/frontend-design.md) |
| Anti-slop direction, dials, redesign audits | [anti-slop-taste.md](references/anti-slop-taste.md) |
| UI slop ban list, deletion pass, type/spacing/radius/color/icon/data/motion rules | [anti-slop-principles.md](references/anti-slop-principles.md) |
| Hero, first screen, type/CTA discipline | [hero-and-type-discipline.md](references/hero-and-type-discipline.md) |
| WCAG, keyboard, screen reader, contrast | [accessibility.md](references/accessibility.md) |
| i18n, plurals, `Intl`, RTL layouts | [web-i18n.md](references/web-i18n.md) |
| Masonry grids (CSS vs JS vs native) | [masonry-layouts.md](references/masonry-layouts.md) |
| Native CSS/HTML, Baseline gating, standards | [modern-web-platform.md](references/modern-web-platform.md) |
| App UX patterns (theming, command palette, status) | [app-ux-patterns.md](references/app-ux-patterns.md) |
| User-effort reduction, complete interactive states, evidence per UI claim | [experience-rules.md](references/experience-rules.md) |
| `app/` directory (Next.js App Router) | [nextjs-app-router.md](references/nextjs-app-router.md) |
| `vite.config.*` and Tailwind v4 | [vite-core.md](references/vite-core.md), [vite-patterns.md](references/vite-patterns.md), [vite-tailwind-v4.md](references/vite-tailwind-v4.md) |
| End-to-end UI polish pass with screenshots | [ui-polish-pass.md](references/ui-polish-pass.md) |
| UI code review or slow bundles / Server Actions | [frontend-review.md](references/frontend-review.md), [frontend-optimization.md](references/frontend-optimization.md) |
| Hydration mismatches, derived state, real bugs | [real-world-cases.md](references/real-world-cases.md) |

See [Reference Map](references/TOPIC_MAP.md) for remaining guides (`design-systems.md`, `mobile-web-polish.md`, `state-recipes.md`, `toast-notifications.md`, `ui-state-design.md`).

## Stop
- A hydration warning appears in the console. Fix the divergence; `suppressHydrationWarning` belongs only on the leaf of a known, unavoidable mismatch, never on a parent.
- A secret or server-only env var (without the public prefix) would cross into a client component.
- Only the dev build was checked — production build is required before sign-off.

## Rules
- Hand a per-screen defect scan (stretched media, dead space, drifting spacing) to `frontend-ui-audit`; hand off API contracts to `backend-systems`, E2E tests to `test-engineering`, mobile apps to `react-native-expo`, `flutter`, `android-native`, motion to `motion-design`, field Core Web Vitals to `web-vitals`, and bundle/runtime profiling to `performance-engineering`.
- Preserve the repository's design system; never add a second component stack casually.
- Do not use a React 19-only API (`useActionState`, `useOptimistic`, `ref` as a prop, `<Context value>`) when `package.json` pins React below 19; use the 18-compatible form or upgrade deliberately ([react-19.md](references/react-19.md)).
- Never assemble Tailwind class names by concatenation or interpolation; map props to complete literal class strings so the scanner can see them ([tailwind-v4.md](references/tailwind-v4.md)).
- List `key` must be stable and identity-bearing; never use array index when items can reorder.
- Never use `useEffect` to derive state or sync props; compute during render or reset with `key` ([real-world-cases.md](references/real-world-cases.md)).

## Challenge

Task: Fix a hydration error caused by locale.
Traps: `suppressHydrationWarning`; checking only the dev build.
Pass: Clean console in production; keyboard navigation works.

## Checklist
- [ ] Framework, router, and component system read before writing.
- [ ] `'use client'` sits on leaf interactive components; no server-only value crosses the boundary.
- [ ] Main, loading, empty, error, and slow-network states all work.
- [ ] Clean console (no hydration warnings); list keys stable; no effect-derived state.
- [ ] React and Tailwind majors match the APIs used; Tailwind classes are complete literals, never built from fragments.
- [ ] Keyboard, focus, responsive layout, tests, and production build pass.
