# Layout, Responsive, and Safe Areas

## Contents
- Spacing rhythm
- Mobile-first and fluid sizing
- Safe areas and mobile viewport
- Overflow hygiene
- Anchors and sticky headers
- Touch hover and scrolling
- Decision table
- Stop and rules
- Checklist

## Spacing rhythm

Create rhythm through intentional variation: tighter spacing inside related clusters, wider spacing between distinct sections. Avoid uniform padding on every element and avoid per-child margins that collapse or leak; put `gap` on the flex or grid parent.

- Choose one spacing scale (4px or 8px rhythm) and extend the repository's existing tokens.
- Off-scale "close enough" values such as 18px when the scale jumps from 16 to 20 are defects.
- Group with proximity first, then dividers or surface tint; nested cards and boxed rows usually mean spacing was not decided.
- Enforce nested corner geometry: `outerRadius = innerRadius + padding`; never reuse the same radius on nested rounded boxes.
- Align siblings to one shared item style; push card footers with `margin-top: auto` and keep heights consistent.

```css
:root {
  --space-2: 0.5rem;
  --space-4: 1rem;
  --space-8: 2rem;
  --space-12: 3rem;
}
.cluster { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.section { display: grid; gap: var(--space-8); padding-block: var(--space-12); }
```

## Mobile-first and fluid sizing

- Design for narrow viewports first; enhance at wider breakpoints.
- Use CSS Grid and Flexbox for layout, and fluid sizing with `clamp()` and `minmax()` instead of JavaScript layout measurements.
- Use `rem`, `em`, `ch`, and container units (`cqi`, `cqw`) for component internals; avoid fixed pixel widths around text.
- Prefer auto-fit grids with `minmax(min(18rem, 100%), 1fr)` for card collections so they collapse without a breakpoint waterfall.
- Container queries for components, media queries for page layout and user preferences (`modern-web-platform.md`).

```css
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
  gap: var(--space-4);
}
.hero-title { font-size: clamp(2rem, 1.25rem + 3vw, 4.5rem); line-height: 1.05; }
```

## Safe areas and mobile viewport

- Enable full-bleed layouts with `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.
- Full-bleed mobile bars, sheets, and floating actions must respect `env(safe-area-inset-*)` with defensive fallbacks.

```css
.bottom-bar {
  padding-bottom: max(16px, env(safe-area-inset-bottom));
  padding-inline: max(16px, env(safe-area-inset-left), env(safe-area-inset-right));
}
```

- Use `100dvh` (with `100vh` fallback) for full-height mobile layouts; `100vh` ignores the address bar and hides bottom UI. `svh` and `lvh` are available where the exact viewport state matters.
- Avoid wrapping `100dvh` containers under a fixed header when it creates dead scroll below short content.
- Keep fixed bottom action bars above the safe area and away from the virtual keyboard.

## Overflow hygiene

- Prevent accidental horizontal scrollbars by fixing overflowing children, not by blindly hiding overflow on the page.
- Check `document.documentElement.scrollWidth <= window.innerWidth + 1` at 320px, 390px, and desktop widths.
- Set `max-width: 100%` on media, `min-width: 0` on flex and grid children containing truncatable text, and `overflow-wrap: anywhere` where unbroken URLs or IDs must wrap.
- Fixed heights and `overflow: hidden` mask layout bugs; prefer intrinsic sizing and reserved boxes (`aspect-ratio`, `width`/`height`) for media.
- Tables need a scroll container with an accessible label or a responsive card alternative; do not clip columns silently.

## Anchors and sticky headers

- Add `scroll-margin-top` on anchor-linked headings and targets when sticky headers exist; add `scroll-padding-block` on the scrolling container so focused elements are never obscured (WCAG 2.4.11).
- Give a fixed header a solid or translucent surface once content scrolls beneath it and verify mobile drawer chrome does not overlap headings, inputs, or sticky footers.
- Do not apply a `transform` to a page wrapper when fixed descendants must stay viewport-positioned; it breaks `position: fixed`.

```css
html { scroll-padding-top: 5rem; scroll-padding-block: 5rem; }
:target, [id] { scroll-margin-top: 5rem; }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
```

## Touch hover and scrolling

- Scope hover effects to `@media (hover: hover) and (pointer: fine)` so touch taps do not leave sticky hover.
- Apply `touch-action: manipulation` on interactive controls and `overscroll-behavior: contain` inside modals, drawers, and sheets.
- Suppress tap highlight only with a deliberate active/focus style; do not remove focus visibility.
- Keep interactive targets at least 44×44 CSS px on touch (`accessibility.md`).
- For masonry and variable-height grids, choose the approach by whether visual order must match DOM order (`masonry-layouts.md`).

## Decision table

| Symptom | Fix |
|---|---|
| Sections have uniform padding and weak grouping | Tighter clusters, wider section gaps; `gap` on parent |
| Inner radius equals outer radius | Recompute `outerRadius = innerRadius + padding` |
| Layout shifts or jumps on resize | Replace JS measurements with Grid/Flex, `clamp()`, `minmax()` |
| Bottom bar hidden under phone browser chrome | Use `100dvh` and safe-area insets |
| Full-bleed bar under notch or home indicator | `viewport-fit=cover` plus `env(safe-area-inset-*)` |
| Horizontal scroll on mobile | Find and fix the overflowing child; `max-width: 100%`, `min-w-0`, wrap long text |
| Anchor target hidden under sticky header | `scroll-margin-top` on target and `scroll-padding-block` on scroller |
| Fixed header overlaps focused field | Add scroll padding and re-test keyboard pass |
| Hover sticks after tap | Move hover into `@media (hover: hover) and (pointer: fine)` |
| Modal scroll pulls background page | `overscroll-behavior: contain` |
| Three-column card grid becomes slivers at 360px | Auto-fit with `minmax(min(18rem, 100%), 1fr)` |

## Stop

- A fixed-height wrapper or `overflow: hidden` is hiding a real overflow defect.
- Full-bleed mobile UI ignores safe-area insets or relies on bare `100vh`.
- Image or media boxes have no reserved dimensions and shift layout.
- Reading order matters but masonry/multi-column reorders visual flow.

## Rules

- Mobile first; breakpoints follow content, not device names.
- One spacing scale and one radius formula; extend the existing tokens.
- Layout is CSS, not JavaScript measurement, unless a measured behavior (virtualization, drag) requires it.
- Safe areas and zoom (200% text, 400% zoom) must keep content usable.
- Route variable-height card grids to `masonry-layouts.md`, component tokens to `design-systems.md`, and easing to `motion-design`.

## Checklist

- [ ] Spacing scale and proximity variations used; no per-child margin leaks.
- [ ] Nested radii satisfy outer = inner + padding; siblings share one style.
- [ ] Layout is mobile-first with Grid/Flex, `clamp()`, and `minmax()`; no JS layout measuring.
- [ ] Safe-area insets and `100dvh` handle mobile chrome and cutouts.
- [ ] Zoom, narrow mobile, and desktop show zero horizontal overflow or clipped content.
- [ ] Anchor targets and focused elements are never obscured by sticky chrome.
- [ ] Hover is pointer-only; touch-action and overscroll behavior verified.
- [ ] Media reserves dimensions; long strings wrap or truncate with full text accessible.
