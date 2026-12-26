# Declutter Pass and Before/After Captures

## Contents
- The questions
- What to reject
- Verdict rubric
- Translation to CSS
- Capture walk
- Audit script
- Composite evidence

## The questions

1. What is the one thing this screen is for? If there are two things, split or demote one.
2. What can be removed and still have it work? Keep removing until something breaks.
3. Where does the eye land first? It must be the primary action or the content, never the chrome.
4. Does it feel inevitable, or decorated?
5. Does it survive the real content: long names, empty lists, errors, slow networks?

## What to reject

| Pattern | Why |
|---|---|
| Boxes inside boxes | Structure drawn instead of designed; spacing should group |
| Four equal stat cards | Nothing is first; numbers compete with the action |
| Glow, gradient, and heavy shadow buttons | Decoration masquerading as hierarchy |
| Badge with border and tinted fill | A word and a dot say the same thing quietly |
| Repeated titles and eyebrow labels | Noise before content |
| Helper text under every field | The label should be enough |
| Equal-weight buttons | The user must guess the main path |
| Modal for a simple edit | Interrupts context; inline editing or disclosure is lighter |
| Emoji or mixed icon sets | Visual noise and inconsistent semantics |
| Desktop shortcut keycaps or command glyphs on touch | Not a touch affordance; hide on coarse pointer and add a real dismiss button |
| Floating status pill, FAB, or bottom bar over content | Dock the status or reserve space; never overlap cards, covers, progress, or inputs |
| Bottom nav with 7–8 unlabeled icons | 4–5 primary destinations plus a More sheet or top bar |
| Translucent sticky header letting content bleed through | Opaque or high-opacity frosted backdrop |
| Redundant pagination on empty or single-page results | Hide when `totalResults === 0` or `totalPages <= 1` |
| Loud gradient heading or seasonal overlay crossing controls | Solid ink heading; overlay stays behind content with `pointer-events: none` |

## Verdict rubric

Score each screen 1 to 5 on focus, restraint, hierarchy, and finish. Write plainly, for example "would not ship: five rows of chrome before the first action". A verdict that is all praise is not a verdict.

| Dimension | 5 means |
|---|---|
| Focus | One question, one primary action, nothing competing with it |
| Restraint | Every remaining element earns its place; decoration removed |
| Hierarchy | Eye lands on primary content or action at a squint |
| Finish | Spacing, type, contrast, states, and responsive behavior are deliberate |

## Translation to CSS

- Radius: pills for buttons, 1 to 1.3rem for surfaces, one scale.
- Borders: soften with `color-mix(in srgb, var(--line) 55%, transparent)`; fills with `color-mix(in srgb, var(--ink) 4–11%, transparent)`.
- Accent: a flat fill on the primary action and focus ring only.
- Type: body 15 to 16px, tight tracking on headings, `text-wrap: balance`.
- Reading column: 34 to 44rem centered; conversation stays flush with the page.
- Composer or main input: one floating surface, icon-only send with an accessible name.
- Touch targets: 44×44 px minimum on mobile; contrast never drops below 4.5:1 text / 3:1 UI.

## Capture walk

Serve the built app statically and mock the API in the browser so every screen has data without a backend. Use one script, run twice (before the change, after it), once per viewport and theme.

```bash
node walk.cjs out/before/desktop-light 1280 800 light
node walk.cjs out/before/mobile-light 390 844 light
node walk.cjs out/before/mobile-narrow-light 375 812 light
node walk.cjs out/before/desktop-dark 1280 800 dark
node walk.cjs out/before/mobile-dark 390 844 dark
```

The script uses Playwright: `page.route('**/api/**', ...)` returns JSON fixtures, `page.screenshot({ path })` writes one file per screen with the same names in both runs. Cover login, empty, filled, a modal or picker, settings, and any list screen, including empty and single-page result sets. Use `isMobile`, `hasTouch`, and coarse-pointer emulation for 320/375/390px. Capture focus, error, empty, and loading states when the screen supports them, scroll sticky chrome over dense text, and open autocomplete popovers, dialogs, drawers, settings rows, and bottom nav in both themes. Apply the visual-QA guardrails in `browser-homologation.md` before scoring.

## Audit script

After each screen, evaluate in the page and print one line:

```js
({
  over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  small: [...document.querySelectorAll('button, a[href], input:not([type=checkbox]), select, textarea')]
    .filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width && r.height < 40 && !e.closest('[hidden]');
    }).length,
  consoleErrors: window.__errors ?? 0,
});
```

Overflow must be 0; compare the small-target count with the before run and never add to it. Keyboard pass and `axe` results are recorded beside the counts. Record the visual-QA guardrail outcomes explicitly: keycaps/glyphs hidden on coarse pointer, dialog/palette dismiss >=44px, horizontal strips unclipped, pagination/breadcrumb/identifier word breaks, sticky bleed, floating overlaps, bottom-nav count and badge bounds, placeholder/header title fit, pagination on empty/single-page, non-text contrast in both themes, checkbox shape, double outlines, settings switch row alignment, drawer width, overlay hit-testing under reduced motion, and label casing.

## Composite evidence

Stack one image per screen: title, before and after desktop side by side, then before and after mobile below. Pillow or a browser screenshot tool is enough. Keep scratch captures outside the repository or in the repository's designated evidence folder; name the states, themes, viewports, and devices not captured.
