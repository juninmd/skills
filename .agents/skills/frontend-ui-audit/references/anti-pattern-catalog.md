# Anti-Pattern Catalog

Each row is a defect to cite and fix. Utility classes are Tailwind; translate to the repo's stack. Values are defaults: the repo's tokens win.

## Contents
1. Media and overlays
2. Density, dead space, wide screens
3. Spacing, grid, alignment
4. Identity and action hierarchy
5. Typography, numbers, raw data
6. CSS hygiene, geometry, surfaces
7. Contrast and accessibility
8. Interactive states and motion

## 1. Media and overlays

| Defect | Fix |
|---|---|
| Vertical poster, logo, or low-resolution image stretched into an very wide banner (`w-full`), upscaled and blurry | Keep a compatible `aspect-ratio`; `object-cover` with `object-center` or `object-top`; or a split hero (sharp image contained on one side, content on the other); with no 16:9 backdrop, fall back to a subtle gradient plus a sharp poster |
| Thumbnails or avatars squashed in a flex row | `shrink-0` and an explicit ratio (`aspect-[2/3]` poster, `aspect-video` episode) |
| Carousel arrows overlap titles or buttons | Reserve horizontal padding or place controls outside the text area |
| Text, badges, or rank numbers on an image are unreadable | Scrim (`bg-gradient-to-t from-black/80 via-black/40 to-transparent`) or a solid pill with `backdrop-blur`; text contrast >= 4.5:1 |

## 2. Density, dead space, wide screens

| Defect | Fix |
|---|---|
| Vertical voids between sections from arbitrary `min-h-*`, `h-screen` on inner sections, or empty containers | Let the parent own spacing: `flex flex-col gap-8` or `gap-10`; drop fixed heights |
| Segmented control or tab pill stretched `w-full` with few items | `w-fit`; if it must span, use underline tabs with a subtle `border-b` |
| Toolbars, lists, or cards stretch on 1440 px+ with over half the row empty | One `max-w-*` on the main container, or move metadata and actions to the right of the card |
| Toolbar split into disconnected rows; header actions ("Clear all", "View library") float mid-screen | One row: `flex items-center justify-between`, actions right-aligned on the title's baseline |

## 3. Spacing, grid, alignment

| Defect | Fix |
|---|---|
| Magic numbers (`mt-[13px]`, `p-[17px]`) | The repo's scale, multiples of 4 or 8 (4, 8, 12, 16, 20, 24, 32) |
| Per-child margins that collapse or leak | `gap` on the flex/grid parent |
| Optically off centers (icon vs text baseline, play glyph in a circle) | Nudge the glyph, not the box; align on the baseline |
| Siblings in a list differ in left axis, height, padding, or border | One shared item style; `items-stretch` on the grid |
| Flex or grid child overflows on long text; fixed `width`/`height` break fluid layout | `min-w-0` on the child; `max-width` plus fluid sizing |

## 4. Identity and action hierarchy

| Defect | Fix |
|---|---|
| Competing accents (pink sidebar, purple badges, blue buttons) with no semantic role | One primary accent plus neutrals; extra hues only for status |
| Several filled buttons in one section | At most one primary CTA; other actions outline or ghost at one fixed height (`h-9`); view toggles and filters grouped |
| Buttons, inputs, selects, cards of one level differ in height, padding, type, or radius | One size and radius token per level |

## 5. Typography, numbers, raw data

| Defect | Fix |
|---|---|
| Raw strings (file names, URLs, IDs) break the card | `truncate` or `line-clamp-1/2` with `min-w-0` on the flex/grid parent; same card height across siblings; full text in `title` or a tooltip |
| Dynamic numbers jump (prices, counters, times, tables) | `tabular-nums` (`font-variant-numeric: tabular-nums`) |
| Ragged headings and paragraphs | `text-wrap: balance` on headings, `pretty` on paragraphs; `line-height` without a unit (about 1.1-1.3 titles, 1.5-1.7 body) |
| iOS zooms on focus | Input `font-size` >= 16px on mobile |

## 6. CSS hygiene, geometry, surfaces

| Defect | Fix |
|---|---|
| `!important`, overridden or redundant classes, stray inline styles, wrapper `div`s with no role, hover or active states that add margin or padding | Remove the override source, use `@layer` order, delete empty wrappers, keep state styles dimension-neutral |
| Nested containers share one `border-radius` | `outer = inner + padding` (a 16px card with `p-2` holds an 8px child) |
| Heavy or random shadows, worst in dark mode | 1px low-opacity border (`border-white/10`) plus stepped surface tones; soft diffuse shadow only on modals, popovers, dropdowns |

## 7. Contrast and accessibility (WCAG 2.2)

| Defect | Fix |
|---|---|
| Text under 4.5:1 (check placeholders and secondary text); borders, icons, focus rings under 3:1 | Raise the token, not one instance |
| Color is the only error or status signal | Add an icon or text |
| `:focus` used, or the focus ring clipped by `overflow-hidden` | `:focus-visible`; move the ring inside or lift the clipping |
| Small hit targets | At least 24x24 px (WCAG 2.2 AA minimum); 44x44 px on touch as the platform guideline; grow the hit area with padding or a pseudo-element, not the visual size |

## 8. Interactive states and motion

| Defect | Fix |
|---|---|
| Layout properties animated (`width`, `height`, `top`, `left`, `margin`) | Animate `transform` and `opacity` only, 150-200 ms ease-out |
| Hover, focus-visible, active, disabled, or loading changes size (border added, weight changed) | Reserve the border or use `box-shadow`/`outline`; keep weight constant |
| Hover, active, or focus lowers contrast | They must raise it |
| Sticky hover on touch | Wrap hover effects in `@media (hover: hover)` |
| Loading button shrinks | Keep the label or lock the width |
| Scroll leaks from a modal or drawer | `overscroll-behavior: contain` |
