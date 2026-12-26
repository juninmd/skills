# Modern CSS and Web Platform Primitives

## Contents
- Standards and adoption policy
- Cascade layers and architecture
- Container queries, :has(), and subgrid
- Native UI primitives
- Anchor positioning, popovers, and View Transitions
- Offscreen and motion controls
- Design tokens
- Decision table
- Stop and rules
- Checklist

Use when choosing between a library and native CSS/HTML, adopting a newer platform feature, or deciding which standard to target. Verify feature availability against [webstatus.dev](https://webstatus.dev/) and [MDN](https://developer.mozilla.org/) before shipping; features marked **verify** need confirmation against the repository's browserslist.

## Standards and adoption policy

| Standard | Status | Do |
|---|---|---|
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | W3C Recommendation | Audit and claim conformance against 2.2 AA. See `accessibility.md`. |
| WCAG 3.0 | Working Draft; does not replace WCAG 2 | Do not cite it as a requirement. |
| Core Web Vitals | LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1 at p75 | Budget against these. Field measurement belongs to `web-vitals`. |
| Design Tokens Format 2025.10 | Community Group report, not a W3C standard | Use `$value`/`$type` JSON for cross-tool tokens; call it "DTCG 2025.10". |

| Baseline status | Rule |
|---|---|
| Widely available | Default. No fallback needed inside the repo's browserslist. |
| Newly available | Allowed when it degrades gracefully or sits behind `@supports`; name the fallback in the PR. |
| Limited availability | Progressive enhancement only: the page must remain complete and usable without it. |

Rules that outrank the table: read the repository's `browserslist` and analytics; test the enhanced and fallback paths; never ship a feature whose absence breaks a primary task.

## Cascade layers and architecture

- Declare `@layer reset, tokens, base, components, utilities;` once at the top of the stylesheet so utilities and component overrides win without `!important`. Put third-party CSS in a lower layer.
- Use `@layer` instead of specificity wars, `!important` escalation, or scattering stylesheet import order.
- Use native nesting when the browserslist allows it; use `@scope` for component-local selectors only as an enhancement (verify support).
- Keep one token source; themes are token sets, not forked components.

## Container queries, :has(), and subgrid

- **Container Queries:** Use `container-type: inline-size` plus `@container` so a component adapts to its parent slot rather than only viewport width; use container units (`cqi`) for internal fluid sizing.
- **`:has()`:** Style parent containers based on child state (checked inputs, invalid fields, empty slots, media presence) without extra JS state. Keep selectors shallow; `:has()` on `body` with a broad subtree can cost style recalculation.
- **Subgrid:** Align nested card and form internals across grid tracks with `grid-template-columns: subgrid` / `subgrid` rows instead of fixed heights or duplicated padding.

```css
.card-slot { container-type: inline-size; container-name: card; }
@container card (min-width: 30rem) {
  .card { grid-template-columns: auto 1fr; }
}
.field:has(:invalid) { border-color: var(--danger); }
.card-grid { display: grid; grid-template-columns: repeat(3, 1fr); }
.card { display: grid; grid-row: span 3; grid-template-rows: subgrid; }
```

## Native UI primitives

| Need | Native option | Notes |
|---|---|---|
| Modal | `<dialog>` + `showModal()` | Focus trap, Esc, `::backdrop`, top layer built in |
| Popover, menu, tooltip surface | `popover` attribute, `popovertarget` | Light dismiss and top layer; manage focus and ARIA roles |
| Anchored floating UI | CSS anchor positioning (`anchor-name`, `position-anchor`, `position-area`, `position-try-fallbacks`) | Verify support; keep a fallback until the browserslist allows it |
| Accordion | `<details name>` | Exclusive groups with no state code |
| Disable subtree | `inert` | Replaces manual `aria-hidden` plus tab-index juggling |
| Auto-growing textarea | `field-sizing: content` | Enhancement only; verify support |

```html
<button popovertarget="menu">Actions</button>
<div id="menu" popover>…</div>

<style>
.trigger { anchor-name: --trigger; }
.panel {
  position: absolute;
  position-anchor: --trigger;
  position-area: bottom span-right;
  position-try-fallbacks: flip-block, flip-inline;
}
</style>
```

- Prefer native primitives before adding a headless library; keep a library when it provides behavior the platform lacks (typeahead, complex roving focus, date logic).
- Native `<select>` still needs explicit theme styling in dark mode (`forms-and-interaction.md`).

## Anchor positioning, popovers, and View Transitions

- Combine `popover` or `<dialog>` with CSS anchor positioning for tooltips, menus, and combobox panels; test fallback placement with `position-try-fallbacks` and ensure the panel stays on screen at 320px.
- Use the View Transitions API as progressive enhancement for route or state continuity: wrap updates so browsers without it still update the DOM, name shared elements with `view-transition-name`, and include a reduced-motion branch.

```js
const update = () => render(nextView);
if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
  update();
} else {
  document.startViewTransition(update);
}
```

- Cross-document `@view-transition { navigation: auto; }` suits multi-page sites; verify support before relying on it.
- Scroll-driven animations (`animation-timeline: scroll()` / `view()`) are limited availability: wrap in `@supports` and keep content readable without the effect.
- `content-visibility: auto` with `contain-intrinsic-size` defers offscreen rendering on long pages and lists; verify anchor positions and find-in-page with it.

```css
.long-list > .row {
  content-visibility: auto;
  contain-intrinsic-size: auto 64px;
}
```

- Prefer compressed `<video autoplay muted loop playsinline>` with a still poster and reduced-motion fallback over heavy animated GIFs; load below-the-fold video/images lazily with modern formats (AVIF/WebP).

## Offscreen and motion controls

- Honor `prefers-reduced-motion`, `prefers-contrast`, and `forced-colors` (Windows high contrast). In forced colors use system colors and keep borders; backgrounds are dropped.
- Use `text-wrap: balance` on headings, `text-wrap: pretty` on long prose (verify support), and `clamp()` for fluid sizes.
- Keep animation to transform/opacity; see `motion-design`.

## Design tokens

- One JSON source in DTCG 2025.10 shape (`$type`, `$value`, aliases like `{color.brand.500}`), compiled by the repository's token tool into CSS custom properties; do not hand-copy values across formats.
- Name tokens by semantic role (`color.surface.raised`), not raw value (`color.gray.200`); layering lives in `design-systems.md`.
- Themes resolve at build time or via `light-dark()`, never by forking components.

## Decision table

| Need | Prefer | Fall back when |
|---|---|---|
| Component adapts to its slot | Container query + `cqi` | Browser lacks support or queries depend on user preference |
| Parent styled from child state | `:has()` | Broad subtree cost is measured as a bottleneck |
| Nested card tracks align | CSS subgrid | Older browser baseline; use explicit grid |
| Floating panel placement | Native `popover` + CSS anchor positioning | Complex typeahead or unsupported baseline; keep accessible library |
| Modal | `<dialog>` | Custom behavior the platform cannot supply |
| Route/state continuity | View Transitions | No support or reduced motion; update immediately |
| Long offscreen list | `content-visibility: auto` or virtualization | Find-in-page/anchor anchors break; measure first |
| Ordering overrides | `@layer` | Third-party CSS outside control; isolate in lower layer |

## Stop

- A feature is "limited availability" and the primary task depends on it. Move it to enhancement or pick a fallback.
- The PR calls WCAG 3 or a Community Group report a W3C standard.
- A numeric budget is quoted from memory; pull it from the repository config or the cited standard.
- A native primitive is added without focus, keyboard, and ARIA verification.

## Rules

- Progressive enhancement: the page must work without newer features.
- Prefer native HTML/CSS before adding a library; keep the repository's existing library when it supplies missing behavior.
- Test enhanced and fallback paths; quote actual browser support from the repository's policy.
- Keep CSS layers deterministic and avoid `!important` escalation.
- Hand field metrics to `web-vitals`, motion behavior to `motion-design`, and browser extensions to `browser-extension`.

## Checklist

- [ ] Target standards and Baseline adoption policy stated; browserslist read.
- [ ] `@layer` order declared; no new `!important` escalation.
- [ ] Container queries, `:has()`, and subgrid used where they replace JS or brittle layout.
- [ ] Native dialog/popover/anchor primitives verified for focus, keyboard, ARIA, and fallback.
- [ ] View Transitions degrade cleanly and honor reduced motion.
- [ ] `content-visibility: auto` and lazy media verified with anchors and find-in-page.
- [ ] Forced-colors, reduced-motion, and contrast preferences handled.
- [ ] Tokens come from one source with semantic names.
