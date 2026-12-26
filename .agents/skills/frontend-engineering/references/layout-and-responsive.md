# Layout, Responsive, and Safe Areas

## Contents
- Spacing rhythm
- Mobile-first and fluid sizing
- Safe areas and mobile viewport
- Overflow hygiene
- Anchors and sticky headers
- Scrollable strips and wrapping navigation
- Sticky chrome, popovers, and floating elements
- Touch chrome and mobile navigation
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

## Scrollable strips and wrapping navigation

- Horizontal scrollable tab, filter, and chip strips must never hard-clip labels or icons. Use `overflow-x: auto` with `scroll-padding-inline` matching the inset, proper start/end padding, and subtle edge fade masks (`mask-image: linear-gradient(...)`), or wrap the items cleanly when they fit. Verify first, last, and active items are fully readable at start, middle, and end.
- Never wrap Prev/Next pagination cards, breadcrumbs, or identifier titles mid-word or mid-identifier. Avoid cramped 50%/50% two-column pagination on narrow mobile; stack cards full width there, and on any single-line title use `min-width: 0`, `overflow-wrap: normal`, and a clean ellipsis with the full text still available.
- Do not hide clipped labels behind an outer `overflow: hidden`; fix the strip padding, mask, or layout instead.

```css
.strip {
  display: flex;
  gap: var(--space-2);
  overflow-x: auto;
  padding-inline: var(--space-4);
  scroll-padding-inline: var(--space-4);
  mask-image: linear-gradient(to right, transparent, black var(--space-3), black calc(100% - var(--space-3)), transparent);
}
.pager__title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; overflow-wrap: normal; }
@media (max-width: 640px) { .pager { grid-template-columns: 1fr; } }
```

## Sticky chrome, popovers, and floating elements

- Sticky headers and toolbars MUST have an opaque or high-opacity frosted backdrop (`background` plus `backdrop-filter`) so scrolling text never bleeds through behind controls. Test with dense text scrolled directly underneath.
- Never float persistent status pills, FABs, or bottom bars over cards, covers, progress bars, or form inputs. Dock status indicators into the header, sidebar, or rail; when a persistent bottom bar is unavoidable, reserve page padding of `bar height + env(safe-area-inset-bottom)`.
- Search autocomplete and quick-filter popovers sit on an opaque elevated surface anchored to the field and never awkwardly bisect or slice page headings. Check them open at every scroll position and viewport.

```css
.sticky-header {
  background: color-mix(in srgb, var(--surface) 92%, transparent);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}
.page { padding-bottom: calc(var(--bottom-bar-height) + env(safe-area-inset-bottom)); }
```

## Touch chrome and mobile navigation

- Hide desktop keyboard-shortcut chrome (`⌘K`, `Ctrl+K`, `/`, `Esc`, `↑↓`, `Enter` keycaps and command-palette `⌘` glyph buttons) under `@media (pointer: coarse)` and narrow mobile viewports. Keep the shortcut discoverable on keyboard and pointer-fine devices only.
- Dialogs, command palettes, and sheets on touch need an explicit dismiss button (`×` or Close, accessible name, at least 44×44 px) inside the surface; never rely on an `Esc` keycap as the only visible close affordance.
- Limit mobile bottom navigation bars to 4–5 primary destinations; move secondary actions into a More sheet or the top bar. Never cram 7–8 unlabeled icons into a horizontally scrolling floating pill. Counter and notification badges stay cleanly inside the bar bounds without clipping or protruding over the top border.
- Mobile side drawers at `<= 640px` span `100%` width or use a clean full scrim, never leaving a narrow sliver that exposes cropped background icons.
- Keep search and input placeholders concise, or shorten the copy on narrow viewports, with `text-overflow: ellipsis` so placeholders never clip mid-character at 375–390 px. In compact reader/detail top bars on mobile, prioritize essential identifiers (chapter/item number) over long prefixes so truncation never hides the meaningful number.

```css
@media (pointer: coarse) { .keycap, .command-glyph { display: none; } }
@media (max-width: 640px) { .drawer { width: 100%; } }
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
| Horizontal tab/chip strip clips first, last, or active label | Add `scroll-padding-inline`, start/end padding, edge fade mask, or wrap |
| 50/50 pagination cards break identifiers at 360px | Stack full width on mobile; use `min-w-0`, `overflow-wrap: normal`, ellipsis |
| Desktop keycaps or command glyph on touch viewport | Hide under `@media (pointer: coarse)`; add explicit 44px dialog dismiss |
| Bottom nav has 7–8 unlabeled icons | Limit to 4–5 destinations; move the rest to a More sheet or top bar |
| Bottom-nav badge clips or protrudes over the bar | Keep badge inside bar bounds and reserve icon space |
| Mobile drawer leaves a sliver of cropped background | Full-width drawer or full scrim at `<= 640px` |
| Search placeholder clips at 375px | Shorter placeholder or ellipsis; verify 375–390px |
| Long prefix hides chapter/item number on mobile | Prioritize the identifier in the compact header |
| Sticky header lets scrolling text bleed through | Opaque or high-opacity background plus backdrop blur |
| Floating status pill or FAB covers cards/inputs | Dock into header/sidebar or reserve bottom padding |
| Autocomplete popover slices a heading | Opaque elevated surface anchored below the field |

## Stop

- A fixed-height wrapper or `overflow: hidden` is hiding a real overflow defect.
- Full-bleed mobile UI ignores safe-area insets or relies on bare `100vh`.
- Image or media boxes have no reserved dimensions and shift layout.
- Reading order matters but masonry/multi-column reorders visual flow.
- A touch/mobile view shows desktop keyboard-shortcut chrome or has no visible dismiss control.
- Horizontal strips clip labels, pagination/identifier text breaks mid-word, or a mode hides the meaningful mobile title.
- Sticky chrome is translucent enough for text to bleed through, or a floating element overlaps cards, covers, progress bars, or inputs.
- Mobile bottom nav exceeds 5 destinations or its badges leave the bar bounds.

## Rules

- Mobile first; breakpoints follow content, not device names.
- One spacing scale and one radius formula; extend the existing tokens.
- Layout is CSS, not JavaScript measurement, unless a measured behavior (virtualization, drag) requires it.
- Safe areas and zoom (200% text, 400% zoom) must keep content usable.
- Hide keyboard-only affordances on coarse pointers; touch surfaces need a visible dismiss control.
- Reserve layout space for floating UI and dock status indicators instead of overlaying content.
- Route variable-height card grids to `masonry-layouts.md`, component tokens to `design-systems.md`, and easing to `motion-design`.

## Checklist

- [ ] Spacing scale and proximity variations used; no per-child margin leaks.
- [ ] Nested radii satisfy outer = inner + padding; siblings share one style.
- [ ] Layout is mobile-first with Grid/Flex, `clamp()`, and `minmax()`; no JS layout measuring.
- [ ] Safe-area insets and `100dvh` handle mobile chrome and cutouts.
- [ ] Zoom, narrow mobile, and desktop show zero horizontal overflow or clipped content.
- [ ] Anchor targets and focused elements are never obscured by sticky chrome.
- [ ] Sticky headers use an opaque/frosted backdrop; floating status/FAB/bottom bars never overlap content.
- [ ] Horizontal strips fade/pad or wrap without clipping; pagination, breadcrumbs, and identifiers never break mid-word.
- [ ] Coarse-pointer keycaps/glyphs hidden; touch dialogs have a >=44px dismiss; bottom nav has <=5 destinations with in-bounds badges.
- [ ] Mobile drawers span full width or use a full scrim; compact headers prioritize identifiers; placeholders truncate cleanly at 375–390px.
- [ ] Hover is pointer-only; touch-action and overscroll behavior verified.
- [ ] Media reserves dimensions; long strings wrap or truncate with full text accessible.
