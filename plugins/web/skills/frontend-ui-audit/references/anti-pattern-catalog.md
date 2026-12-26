# Anti-Pattern Catalog

Each row is a defect to cite and fix. Utility classes are Tailwind; translate to the project stack. Values are defaults: the project tokens win.

## Contents
1. Media and overlays
2. Density, dead space, wide screens
3. Spacing, grid, alignment
4. Identity, action hierarchy, and anti-slop
5. Typography, numbers, raw data
6. CSS hygiene, geometry, surfaces
7. Contrast and accessibility (WCAG 2.2)
8. Interactive states, forms, and motion
9. States, copy, and dark mode

## 1. Media and overlays

| Defect | Fix |
|---|---|
| Vertical poster, logo, or low-resolution image stretched into a very wide banner (`w-full`), upscaled and blurry | Keep a compatible `aspect-ratio`; `object-cover` with `object-center` or `object-top`; or a split hero (sharp image contained on one side, content on the other); with no compatible backdrop, fall back to a flat surface plus a sharp poster |
| Thumbnails or avatars squashed in a flex row | `shrink-0` and an explicit ratio (`aspect-[2/3]` poster, `aspect-video` episode) |
| Carousel arrows overlap titles or buttons | Reserve horizontal padding or place controls outside the text area |
| Text, badges, or rank numbers on an image are unreadable | Solid scrim or token surface behind the text; contrast ≥ 4.5:1 |
| Images or video without dimensions cause CLS | Explicit `width`/`height` or `aspect-ratio` on every media box |
| Ambient or seasonal decorative overlay crosses buttons, badges, or readable copy; keeps moving under reduced motion | Keep it strictly behind interactive surfaces with `pointer-events: none` and low opacity; never intersect controls or copy; disable under `prefers-reduced-motion` |
| Search autocomplete or quick-filter popover is translucent or slices a page heading | Opaque elevated surface anchored to the field; never awkwardly bisect or cover headings |

## 2. Density, dead space, wide screens

| Defect | Fix |
|---|---|
| Vertical voids between sections from arbitrary `min-h-*`, `h-screen` on inner sections, or empty containers | Let the parent own spacing: `flex flex-col gap-8` or `gap-10`; drop fixed heights |
| Segmented control or tab pill stretched `w-full` with few items | `w-fit`; if it must span, use underline tabs with a subtle `border-b` |
| Toolbars, lists, or cards stretch on 1440 px+ with over half the row empty | One `max-w-*` on the main container, or move metadata and actions to the right of the card |
| Toolbar split into disconnected rows; header actions ("Clear all", "View library") float mid-screen | One row: `flex items-center justify-between`, actions right-aligned on the title baseline |
| Mobile bottom nav crams 7–8 unlabeled icons into a scrolling floating pill | 4–5 primary destinations max; move secondary actions into a More sheet or top bar |
| Bottom-nav notification or counter badge clips or protrudes over the bar border | Keep the badge cleanly inside bar bounds and reserve icon space; verify at 320–390 px |

## 3. Spacing, grid, alignment

| Defect | Fix |
|---|---|
| Magic numbers (`mt-[13px]`, `p-[17px]`) | The project scale, multiples of 4 or 8 (4, 8, 12, 16, 20, 24, 32) |
| Per-child margins that collapse or leak | `gap` on the flex/grid parent |
| Optically off centers (icon vs text baseline, play glyph in a circle) | Nudge the glyph, not the box; align on the baseline |
| Siblings in a list differ in left axis, height, padding, or border | One shared item style; `items-stretch` on the grid |
| Flex or grid child overflows on long text; fixed `width`/`height` break fluid layout | `min-w-0` on the child; `max-width` plus fluid sizing |
| Uniform padding on every section kills rhythm | Tighter spacing inside related clusters, wider spacing between sections |
| Scrollable horizontal tab/chip strip hard-clips first, last, or active label or icon | `scroll-padding-inline`, start/end padding, subtle edge fade mask (`mask-image: linear-gradient(...)`), or clean wrap |
| Prev/Next pagination cards or breadcrumbs break identifiers mid-word on mobile | Stack cards full width on narrow mobile; use `min-width: 0`, `overflow-wrap: normal`, and clean ellipsis with full text available |
| Settings row drops its toggle switch onto an orphan blank row on mobile | Keep label and description left, switch aligned right on the same row |
| Mobile side drawer (`<= 640px`) leaves a narrow sliver of cropped background icons | Span `100%` width or show a clean full scrim |
| Compact mobile reader/detail header truncates away the meaningful identifier | Prioritize chapter/item number over the long prefix |

## 4. Identity, action hierarchy, and anti-slop

| Defect | Fix |
|---|---|
| Competing accents (pink sidebar, purple badges, blue buttons) with no semantic role | One primary accent plus neutrals; extra hues only for status |
| Several filled buttons in one section | At most one primary CTA; other actions outline or ghost at one fixed height (`h-9`); view toggles and filters grouped |
| Buttons, inputs, selects, cards of one level differ in height, padding, type, or radius | One size and radius token per level |
| Colored side-stripe border (`border-left`/`border-right` ≥ 2px) as decoration on a card or alert | Remove the stripe; use spacing, tint, or a labeled leading icon |
| Gradient-filled text (`bg-clip-text` with gradient), including loud decorative gradients on section or results headings | Solid ink token with hierarchy from scale, weight, and color |
| Purple/violet-on-black neon glow or gratuitous dark halo | Deliberate hue with readable mid-tones |
| Decorative glassmorphism (`backdrop-blur` plus translucent border) on default cards | Flat or raised token surface; blur only for purposeful overlays |
| Nested cards (card inside a card) with repeated borders | One surface or a hairline divider; let spacing group |
| Identical icon-tile feature grid or cliché hero-metric template | Recompose around the subject; use a table, list, or quiet inline stat strip |
| Emoji used as a UI icon or mixed icon sets | One crisp SVG icon set; decorative icons `aria-hidden="true"` |
| Modal used as first thought for simple edits | Inline edit, disclosure, slide-over, or dedicated route |
| Gray text on a colored background | Tinted dark/light ink with verified contrast |
| Toolbar of labelled buttons with no hierarchy | Icon-only with accessible names; active view keeps its label |
| Single-pill toggle label shows both directions (`desc / asc`) with no clear active state | Make the active direction unmistakable with visible state text/icon and matching `aria-pressed` or selected state |
| Rendered weekday, genre, or status labels mix capitalization across peers | Normalize to one casing rule per data set |

## 5. Typography, numbers, raw data

| Defect | Fix |
|---|---|
| Raw strings (file names, URLs, IDs) break the card | `truncate` or `line-clamp-1/2` with `min-w-0` on the flex/grid parent; same card height across siblings; full text in `title` or a tooltip |
| Dynamic numbers jump (prices, counters, times, tables) | `tabular-nums` (`font-variant-numeric: tabular-nums`) |
| Ragged headings and paragraphs | `text-wrap: balance` on headings, `pretty` on paragraphs; unitless `line-height` (about 1.1–1.3 titles, 1.5–1.7 body) |
| Body text runs past 75ch on wide screens | Cap reading measure at 65–75ch |
| iOS zooms on focus | Input `font-size` ≥ 16px on mobile |
| Four or more type sizes or mixed serif/sans in product UI | One typeface and a tight ladder; brand serif restricted to its slot |
| Eyebrow labels, pulsing icons, or scroll-reveal hiding content | Delete the chrome; content visible at rest |
| Placeholder used as the only label, or vague "Submit" copy | Visible label; specific action verbs and helpful empty/error copy |
| Search or input placeholder clips mid-character at 375–390 px | Keep copy concise or shorten it on narrow viewports with `text-overflow: ellipsis` |

## 6. CSS hygiene, geometry, surfaces

| Defect | Fix |
|---|---|
| `!important`, overridden or redundant classes, stray inline styles, wrapper `div`s with no role, hover or active states that add margin or padding | Remove the override source, use `@layer` order, delete empty wrappers, keep state styles dimension-neutral |
| Nested containers share one `border-radius` | `outer = inner + padding` (a 16px card with `p-2` holds an 8px child) |
| Heavy or random shadows, worst in dark mode | 1px low-opacity border (`border-white/10`) plus stepped surface tones; soft diffuse shadow only on modals, popovers, dropdowns |
| `transition: all` or layout properties animated | Explicit `transform`/`opacity` transitions; `150–250ms` ease-out |
| Body scrolls behind a modal or drawer | `overscroll-behavior: contain` |
| Horizontal scroll at 320–390px | Fix the overflowing child; `max-width: 100%`, `min-w-0`, wrap long text |
| Anchor target hidden under sticky header | `scroll-margin-top` on target and `scroll-padding-block` on scroller |
| Full-bleed mobile bar under notch/home indicator | `viewport-fit=cover` and `env(safe-area-inset-*)` |
| Fixed header/footer obscures focused element | Add scroll padding; verify keyboard pass at 400% zoom |
| Sticky header or toolbar translucent enough for scrolled text to bleed through | Opaque or high-opacity frosted `background` plus `backdrop-filter` |
| Persistent status pill, FAB, or bottom bar floats over cards, covers, progress bars, or inputs | Dock status into header/sidebar/rail or reserve bottom padding equal to bar height + `env(safe-area-inset-bottom)` |
| Active border and focus ring stack into uneven double outlines on tabs or pills | One dimension-neutral active state plus a clean offset `:focus-visible` ring |
| Desktop shortcut keycaps (`⌘K`, `Ctrl+K`, `/`, `Esc`, `↑↓`, `Enter`) or command-palette `⌘` glyph button remain on touch/coarse-pointer viewports | Hide under `@media (pointer: coarse)` and narrow mobile; add a visible >=44px dismiss button inside dialogs/palettes |

## 7. Contrast and accessibility (WCAG 2.2)

| Defect | Fix |
|---|---|
| Text under 4.5:1 (check placeholders and secondary text); borders, icons, focus rings under 3:1 | Raise the token, not one instance |
| Progress bar empty track, light-mode search trigger, or icon button below 3:1 in either theme | Raise the semantic token; verify non-text contrast >=3:1 in BOTH light and dark themes |
| Multi-select filter options use circular radio-like indicators | Square checkbox indicators; reserve circles for single-choice radios |
| Color is the only error or status signal | Add an icon or text |
| `:focus` used, or the focus ring clipped by `overflow-hidden` | `:focus-visible`; move the ring inside or lift the clipping |
| Small hit targets | At least 24×24 px (WCAG 2.2 AA minimum); 44×44 px on touch as the platform guideline; grow the hit area with padding or a pseudo-element, not the visual size |
| `div` or `span` used as a button or link | Native `<button>` / `<a href>` with keyboard support |
| Drag or swipe is the only way to act | Add single-pointer and keyboard alternatives |
| OTP or password field blocks paste | Remove paste prevention; support autocomplete and password managers |
| Icon-only button lacks a name | Add `aria-label`; hide decorative icons with `aria-hidden="true"` |

## 8. Interactive states, forms, and motion

| Defect | Fix |
|---|---|
| Layout properties animated (`width`, `height`, `top`, `left`, `margin`) | Animate `transform` and `opacity` only, 150–200 ms ease-out |
| Hover, focus-visible, active, disabled, or loading changes size (border added, weight changed) | Reserve the border or use `box-shadow`/`outline`; keep weight constant |
| Hover, active, or focus lowers contrast | They must raise it |
| Sticky hover on touch | Wrap hover effects in `@media (hover: hover)` |
| Loading button shrinks | Keep the label or lock the width |
| Scroll leaks from a modal or drawer | `overscroll-behavior: contain` |
| Form error only in a banner; submit disabled until every field touched | Inline error with `aria-describedby`; focus first invalid field; allow submit to surface errors |
| `user-scalable=no` or input font under 16px | Enable pinch zoom and keep mobile inputs ≥ 16px |
| Unsaved changes lost on navigation | Warn and preserve drafts |
| Dialog or palette on touch relies on an `Esc` keycap as the only visible close affordance | Add an explicit touch-friendly dismiss button (`×` or Close, >=44px target) inside the surface |

## 9. States, copy, and dark mode

| Defect | Fix |
|---|---|
| Blank panel for empty state or "No data" for both empty and filtered results | Explain what belongs here and offer create/clear action |
| Spinner replaces the page instead of keeping layout | Keep layout, mark only updating region; reserve space for skeletons |
| Error says "Something went wrong" or loses input | State cause and fix; preserve input; show retry |
| Destructive action fires immediately with no undo | Confirm with target named or provide Undo |
| Dropdown unreadable in Windows dark mode | Set `color-scheme`, style native `<select>` background/text |
| Theme flashes on load | Apply theme before first paint; default to `prefers-color-scheme` |
| Hard-coded date/number/currency format | Use `Intl.DateTimeFormat` / `Intl.NumberFormat` with explicit locale and timezone |
| Redundant pagination (`Prev` / `Page 1` / `Next`) shown for empty or single-page results | Hide when `totalResults === 0` or `totalPages <= 1`; render only for multi-page results |
