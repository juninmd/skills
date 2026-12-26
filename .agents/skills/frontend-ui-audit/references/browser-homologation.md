# Screen-by-Screen Browser Audit

Use when asked for a live visual and functional audit of a frontend in a real browser, screen by screen, across states, themes, and viewports.

## Scope and viewports

- **Desktop:** `>= 1280 x 800`
- **Narrow mobile:** `320 x 667` to `390 x 844`
- **Themes:** light and dark when the product supports both
- **Scroll:** walk every screen from top (`0`), through mid-page, to bottom (`100%`), and back to top

## States per screen

Exercise every state that applies and mark non-applicable states explicitly as `N/A`:

- `data`: populated happy path and interactive flows
- `loading`: skeletons, spinners, disabled submit
- `empty`: true empty dataset and empty filtered/search result
- `error`: validation errors, failed fetch with retry
- `focus`: keyboard focus on primary controls, dialogs, and error summaries
- `overflow`: long names, unbroken URLs, zoom at 200%, narrow width

## Browser inspection checklist

At each scroll position, theme, and viewport, inspect:

1. **Chrome and fixed/sticky controls:** menu, sidebar, mobile drawer, header, footer, sticky sidebars, bottom tab bars. Confirm zero overlap with headings, inputs, cards, table rows, or focused elements while scrolling.
2. **Containment:** zero horizontal scroll (`scrollWidth <= innerWidth + 1`), zero elements escaping the viewport, zero clipped text or controls, and no dead scroll below short screens.
3. **Density and voids:** flag arbitrary `min-h-*`/`h-screen` wrappers and empty right halves on wide screens.
4. **Console, network, and accessibility:** zero uncaught console or page errors, zero failed network requests (expected negative fixture responses are documented), and `axe` (WCAG 2.2 A/AA) clean on each rendered screen, state, and theme.
5. **Keyboard:** reach every control with Tab and Shift+Tab, activate with Enter/Space, close with Esc, use arrow keys in composite controls, and check focus is visible and never hidden behind sticky chrome.
6. **Targets and gestures:** no interactive target below 44×44 px on mobile or 24×24 px on desktop; every drag/swipe gesture has a single-pointer and keyboard alternative.

## Required matrix

Report every checked combination in one table:

| Screen | State | Theme | Desktop (`1280px`) | Narrow Mobile (`320-390px`) | Browser observations |
|---|---|---|---|---|---|
| `/route` | `data` / `loading` / `empty` / `error` | light / dark | `Proven` / `Fixed & Proven` / `N/A` / `Unproven` | `Proven` / `Fixed & Proven` / `N/A` / `Unproven` | Concrete geometry, scroll, chrome, or state evidence |

## Evidence and closure

1. Record what was actually observed in the browser; never infer visual behavior from code alone.
2. Fix reproduced defects in place at the shared layout, component, or token layer.
3. Capture before and after screenshots for every reproduced defect and redesign at the failing viewport, theme, state, and scroll position, with the same seeded data.
4. Include interactive states (focus, error, empty, loading) and at least one light/dark pair when the product supports dark mode.
5. List every untested path or device explicitly as `Unproven` (for example physical iOS Safari, live payment settlement, routes without a runnable state).
6. Attach `lint`, production `build`, typecheck, unit/E2E tests, and `axe` results as complementary evidence.

## Free audit tooling

Pick tools that match the stack and gap; do not install paid-only services.

| Layer | Tooling | What it catches |
|---|---|---|
| Accessibility (WCAG 2.2) | axe-core CLI/playwright, pa11y-ci, accessibility-checker, Accessibility Insights CLI | Contrast, ARIA, landmarks, forms, target/focus structure |
| Performance and rendering | Lighthouse CI, bundle size audits, React render profiler | LCP/CLS/INP budgets, route crawl, re-render noise, bundle regressions |
| Visual regression | Playwright `toHaveScreenshot()`, backstop, lost-pixel | Pixel diffs, layout drift, responsive regressions |
| CSS, HTML, and hygiene | stylelint, CSS analyzer, html-validate, knip | CSS complexity/specificity, logical RTL rules, invalid nesting, dead files/exports |
| Browser inspection | DevTools, Playwright traces | Computed styles, accessibility tree, console/network errors, screenshots during edits |
