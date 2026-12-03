# Screen-by-Screen Browser Homologation

Use when asked for a live visual and functional audit of a frontend in a real browser, screen by screen, across states and viewports.

## Scope & Viewports

- **Desktop:** `>= 1280 x 800`
- **Narrow mobile:** `320 x 667` to `390 x 844`
- **Scroll:** walk every screen from top (`0`), through mid-page, to bottom (`100%`), and back to top.

## States Per Screen

Exercise every state that applies to the screen and mark non-applicable states explicitly as `N/A`:

- `data` (populated happy path and interactive flows)
- `loading` (skeletons, spinners, disabled submit)
- `empty` (true empty dataset and empty filtered/search result)
- `error` (validation errors, failed fetch with retry)

## Browser Inspection Checklist

At each scroll position and viewport, inspect:

1. **Chrome and fixed/sticky controls:** menu, sidebar, mobile drawer, header, footer, sticky sidebars, and bottom tab bars. Confirm zero overlap with headings, inputs, cards, or table rows while scrolling.
2. **Containment:** zero horizontal scroll (`scrollWidth <= innerWidth + 1`), zero elements escaping the viewport, and zero clipped text or controls.
3. **Density and voids:** flag unnecessary empty space (such as `100dvh` wrappers nested under a fixed header creating dead scroll below short screens).
4. **Console and accessibility:** zero console or uncaught page errors; run `axe` (WCAG 2.2 A/AA) on each rendered screen and state.

## Required Matrix

Report every checked combination in one table:

| Screen | State | Desktop (`1280px`) | Narrow Mobile (`320-390px`) | Browser Observations |
|---|---|---|---|---|
| `/route` | `data` / `loading` / `empty` / `error` | `Proven` / `Fixed & Proven` / `N/A` / `Unproven` | `Proven` / `Fixed & Proven` / `N/A` / `Unproven` | Concrete geometry, scroll, chrome, or state evidence |

## Evidence & Closure

1. Record what was actually observed in the browser; never infer visual behavior from code alone.
2. Fix reproduced defects in place at the shared layout, component, or token layer.
3. Capture before and after screenshots for every reproduced defect at the failing viewport and scroll position.
4. List every untested path or device explicitly as `Unproven` (e.g., physical iOS Safari, live payment settlement, routes without a runnable state).
5. Attach `lint`, production `build`, unit/E2E tests, and `axe` results as complementary evidence.

## Open-Source & Free Audit Tooling

Pick only the tools that match the stack and gap being audited; never install paid-only services when a free CLI covers the check.

| Layer | Open-Source / Free Tools | What It Catches |
|---|---|---|
| Accessibility (WCAG 2.2) | `@axe-core/playwright`, `@axe-core/cli`, `accessibility-checker` (IBM Equal Access), `pa11y-ci`, Microsoft Accessibility Insights CLI | Contrast, ARIA, landmarks, forms, target/focus structure |
| Performance & Rendering | `@lhci/cli` (Lighthouse CI), `unlighthouse`, `react-scan`, `size-limit` | LCP/CLS/INP budgets, site-wide route crawl, unnecessary React re-renders, bundle regressions |
| Visual Regression | Playwright `toHaveScreenshot()`, `backstopjs`, `lost-pixel`, `argos` (OSS core) | Pixel diffs, layout drift, responsive regressions |
| CSS, HTML & Hygiene | `@projectwallace/css-analyzer`, `stylelint`, `html-validate`, `vnu-jar`, `knip`, `hint` (`webhint`) | CSS complexity/specificity, logical RTL rules, invalid HTML nesting, dead files/exports/deps, cross-browser/ARIA hints |
| Live Agent Inspection | Chrome DevTools MCP, Playwright MCP | Computed styles, accessibility tree, console/network errors, screenshots during edits |
