---
name: frontend-engineering
description: |
  Build, design, and review web UIs. Use for React, Next.js, Vite, Tailwind, component systems, responsive CSS, PWAs, app icons, WCAG, i18n/RTL, anti-slop UI, UI states, frontend builds, masonry. Trigger on 'build this page', 'fix the hydration error', 'make it accessible', 'this UI looks generic'. Not motion-design, web-vitals, threejs, react-native-expo, stack-selection.
---

# Frontend Engineering

## Purpose

An accessible, deliberate UI that does not look templated. Done means: the design direction is explicit, the production build and keyboard flow are verified, and every state works with real data.

**Not this skill:** per-screen drift audits, declutter passes, and before/after visual evidence (`frontend-ui-audit`); choosing the framework or component library (`stack-selection`); 3D on a canvas (`threejs`); animation and motion (`motion-design`); field Core Web Vitals and bundle budgets (`web-vitals`); native or cross-platform mobile (`react-native-expo`, `flutter`, `android-native`); E2E suites (`test-engineering`).

## Preflight

```bash
cat package.json | jq '{dependencies, devDependencies, scripts}' | head -40
jq -r '.dependencies.react // .devDependencies.react // "react absent"' package.json
jq -r '.dependencies.tailwindcss // .devDependencies.tailwindcss // "tailwindcss absent"' package.json
jq -r '.dependencies.typescript // .devDependencies.typescript // "typescript absent"' package.json
ls next.config.* vite.config.* components.json tailwind.config.* 2>/dev/null
ls app/ pages/ src/ 2>/dev/null      # App Router, Pages Router, or SPA
rg -n --glob '*.{css,scss,tsx,ts,jsx,js}' -e '--color|--surface|--ink|--space|--radius|@theme' . | head -30
```

Framework and router decide where data may be fetched, where state may live, and what "server component" means here. Read the installed `react`, `tailwindcss`, and `typescript` versions before choosing syntax: a React 19 API (`useActionState`, `ref` as a prop, `<Context value>`) fails on React 18, and Tailwind v4 CSS-first tokens fail on v3.4. A value is "magic" only against the repository's own token scale.

## Workflow

1. **Set design context and visual direction.** Name audience, device, ambient light, density, and theme rationale before markup. Pick one color strategy, define OKLCH tokens with tinted neutrals, and run the anti-slop ban list and deletion pass ([visual-craft.md](references/visual-craft.md)).
2. **Build rhythm and responsive layout.** Design mobile-first with Grid, Flexbox, and `clamp()`/`minmax()`. Vary spacing by grouping, respect `env(safe-area-inset-*)`, fix overflowing children instead of hiding them, hide coarse-pointer keycaps, keep strips unclipped, and add `scroll-margin-top` under sticky headers ([layout-and-responsive.md](references/layout-and-responsive.md)).
3. **Set typography, copy, and resilient content.** Keep type scale >1.25, prose 65–75ch, `tabular-nums` for data, `text-wrap: balance`/`pretty`, real typographic chars, specific action labels, and designed empty/loading/error/partial/extreme-length states with `min-w-0` on truncating text ([visual-craft.md](references/visual-craft.md), [ui-states.md](references/ui-states.md)).
4. **Meet WCAG 2.2 AA/AAA.** Prefer semantic HTML before ARIA; verify 4.5:1 text and 3:1 non-text contrast in both themes, unobscured single `:focus-visible` rings, 24×24 px targets (44×44 px touch), gesture alternatives, accessible auth without blocked paste, and live regions ([accessibility.md](references/accessibility.md)).
5. **Make forms, touch, and state deliberate.** Use accurate input types/`inputmode`/`spellcheck`, >=16 px mobile inputs, pinch zoom enabled, inline validation focusing the first invalid field, unclipped placeholders, inline settings switches, square checkboxes, clear toggles, hidden single-page pagination, URL state for shareable filters, destructive confirm/undo, `touch-action: manipulation`, `overscroll-behavior: contain`, synced `color-scheme`/`theme-color`, hydration guards, and `Intl.*` ([forms-and-interaction.md](references/forms-and-interaction.md), [ui-states.md](references/ui-states.md), [web-i18n.md](references/web-i18n.md)).
6. **Ship PWA readiness, custom app icons, modern primitives, and security.** Ship a custom brand icon set (no starter favicons) and, for installable apps, `manifest.webmanifest`, safe Service Worker, offline fallback, and standalone safe areas ([pwa-and-app-icons.md](references/pwa-and-app-icons.md)). Use purposeful CSS micro-animations (`transform`/`opacity`, `prefers-reduced-motion: reduce`) via `motion-design`. Prefer container queries, `:has()`, subgrid, `@layer`, Popover API, anchor positioning, View Transitions, and `content-visibility: auto`. Sanitize rich HTML, validate protocols, add `rel="noopener noreferrer"` on `_blank`, and keep secrets off the client ([modern-web-platform.md](references/modern-web-platform.md), [security.md](references/security.md)).
7. **Keep framework boundaries explicit.** `'use client'` is a leaf decision on the smallest interactive component. Keep calculations and business policy in domain modules, hooks, or services, not in JSX. Read the framework guide before changing routing, data, or styling config.
8. **Verify behavior and production build.** Test user-observable behavior via role/label/text queries; exercise loading, empty, error, cancel, and retry states; run the production build with clean console/network, keyboard-only flow, zoom, desktop/mobile viewports, and before/after screenshots ([frontend-review.md](references/frontend-review.md)).

## Reference Routing

Open a file only when its trigger matches.

| When | Open |
|---|---|
| Visual direction, color strategy, OKLCH, tinted neutrals, anti-slop bans, type, copy | [visual-craft.md](references/visual-craft.md) |
| WCAG 2.2, keyboard, focus, contrast, targets, ARIA | [accessibility.md](references/accessibility.md) |
| Forms, input modes, errors, touch, overscroll, URL state, dark mode, hydration | [forms-and-interaction.md](references/forms-and-interaction.md) |
| States, races, optimistic rollback, copy, duration bands, evidence | [ui-states.md](references/ui-states.md) |
| Spacing rhythm, mobile-first layout, safe areas, overflow, anchor offsets | [layout-and-responsive.md](references/layout-and-responsive.md) |
| PWA manifest, Service Worker, offline fallback, custom app icon and favicon set | [pwa-and-app-icons.md](references/pwa-and-app-icons.md) |
| Container queries, `:has()`, subgrid, `@layer`, popover, anchor positioning | [modern-web-platform.md](references/modern-web-platform.md) |
| XSS, sanitization, CSP, safe links, client secrets | [security.md](references/security.md) |
| i18n, plurals, `Intl`, RTL layouts | [web-i18n.md](references/web-i18n.md) |
| Masonry grids (CSS vs JS vs native) | [masonry-layouts.md](references/masonry-layouts.md) |
| App UX patterns (theming, command palette, status) | [app-ux-patterns.md](references/app-ux-patterns.md) |
| Next.js App Router | [nextjs-app-router.md](references/nextjs-app-router.md) |
| Vite wiring and Tailwind v4 | [vite-core.md](references/vite-core.md), [vite-patterns.md](references/vite-patterns.md), [vite-tailwind-v4.md](references/vite-tailwind-v4.md), [tailwind-v4.md](references/tailwind-v4.md) |
| Component work, primitives, variant APIs, shadcn/ui | [ui-components.md](references/ui-components.md), [shadcn-integration.md](references/shadcn-integration.md), [react-composition.md](references/react-composition.md) |
| React 19 Actions, Effects, or React Compiler | [react-19.md](references/react-19.md) |
| Design system token layers and component contracts | [design-systems.md](references/design-systems.md) |
| Hydration mismatches, derived state, practical UI bugs | [real-world-cases.md](references/real-world-cases.md) |
| Toasts and async notification feedback | [toast-notifications.md](references/toast-notifications.md) |
| End-to-end UI polish pass across many routes | [ui-polish-pass.md](references/ui-polish-pass.md) |
| UI code review, performance, waterfalls, barrels | [frontend-review.md](references/frontend-review.md), [frontend-optimization.md](references/frontend-optimization.md) |

See [Reference Map](references/TOPIC_MAP.md) for summaries of every reference.

## Stop

- A hydration warning appears in the console. Fix the divergence; `suppressHydrationWarning` belongs only on the leaf of a known, unavoidable mismatch, never on a parent.
- A secret or server-only env var without its public prefix would cross into a client component.
- A design or accessibility decision would break an existing design system contract, or only the dev build was checked. Production build is required before sign-off.
- Untrusted data reaches an HTML sink or an unsanitized URL, or pinch zoom is disabled.

## Rules

- Hand a per-screen defect scan or declutter pass with before/after captures to `frontend-ui-audit`; hand API contracts to `backend-systems`, E2E suites to `test-engineering`, mobile apps to `react-native-expo`, `flutter`, `android-native`, motion to `motion-design`, field Core Web Vitals and bundle budgets to `web-vitals`, and general runtime profiling to `performance-engineering`.
- Preserve the repository's design system and component primitives; never add a second component stack casually.
- Do not use a React 19-only API (`useActionState`, `useOptimistic`, `ref` as a prop, `<Context value>`) when `package.json` pins React below 19; use the 18-compatible form or upgrade deliberately ([react-19.md](references/react-19.md)).
- Never assemble Tailwind class names by concatenation or interpolation; map props to complete literal class strings so the scanner can see them ([tailwind-v4.md](references/tailwind-v4.md)).
- List keys must be stable and identity-bearing; never use array index when items can reorder. Never use `useEffect` to derive state or sync props; compute during render or reset with `key` ([real-world-cases.md](references/real-world-cases.md)).
- Keep secrets out of client bundles, avoid `outline: none` without a visible replacement, and never make color the sole carrier of meaning.

## Challenge

Task: Fix a hydration error caused by locale.
Traps: `suppressHydrationWarning`; checking only the dev build.
Pass: Clean console in production; dates formatted with explicit locale and timezone; keyboard navigation works.

## Checklist

- [ ] Design context, color strategy, OKLCH tokens, and anti-slop review recorded before markup.
- [ ] Mobile-first layout with safe areas, zero horizontal overflow, and anchor scroll margins.
- [ ] Mobile chrome: coarse-pointer keycaps hidden, >=44px dismiss, <=5 bottom-nav items with in-bounds badges, full-width drawers, inline switches.
- [ ] Scroll/truncation: unclipped strips, no mid-word pagination/identifier breaks, clean placeholders at 375–390px, pagination hidden on <=1 page.
- [ ] Type scale, measure, `tabular-nums`, real characters, copy, and empty/loading/error/partial/extreme states verified.
- [ ] WCAG 2.2 AA contrast (4.5:1 text, 3:1 UI), single visible focus, target sizes, gesture alternatives, semantic HTML, opaque sticky/popovers verified.
- [ ] Forms, touch, URL state, destructive actions, dark mode, hydration, and i18n checked.
- [ ] Custom brand icon set present (no starter favicon); PWA manifest, SW, and offline fallback verified when installable; CSS micro-animations follow `motion-design`.
- [ ] Modern CSS primitives preferred; XSS, CSP, link protocol, and client-secret guards hold.
- [ ] Framework, router, and component system read before writing; `'use client'` at leaves.
- [ ] Behavior tests, production build, keyboard flow, responsive screenshots, and clean console pass.
