# Accessibility (WCAG 2.2 AA/AAA)

## Contents
- Target and workflow
- Semantic HTML before ARIA
- Contrast
- Focus management and visibility
- Target size and pointer alternatives
- Forms, authentication, and errors
- Live regions and async feedback
- Keyboard pass and route changes
- Motion, resize, and color independence
- Automated checks
- Decision table
- Stop and rules
- Checklist

## Target and workflow

Name the conformance target (usually WCAG 2.2 AA; AAA where the product commits to it), the critical journeys in scope, and the assistive technology used to verify. "Make it accessible" is not a target; "checkout completes with keyboard and a screen reader at AA" is.

```bash
rg -n "role=|aria-" src/ | head -30          # how much ARIA is load-bearing
rg -l "eslint-plugin-jsx-a11y|axe-core|jest-axe" package.json
```

Work in this order: structure and semantics, keyboard path, accessibility tree and screen reader, sensory checks (contrast, resize, target size, reduced motion), then automated regression checks.

## Semantic HTML before ARIA

Use native elements first: `<button>` for actions, `<a href>` for navigation (so modifier-click and middle-click work), `<label>` for inputs, `<main>`, `<nav>`, `<header>`, `<footer>`, `<table>` for tabular data, and `<dialog>` where it fits. Never use `<div onClick>` or `<span onClick>` for interactive controls. ARIA adds semantics, not behavior.

- Give every view one `<h1>` and keep headings strictly hierarchical (`h1` → `h2` → `h3`, no skipped levels).
- Include a skip-to-main-content link that targets an element present on every route.
- Label every input programmatically. Placeholder text is not a label.
- Icon-only buttons need an accessible name (`aria-label`); decorative icons and media use `aria-hidden="true"` or `alt=""`.
- The accessible name must contain the visible text (WCAG 2.5.3). Do not rewrite a control's name with a longer different phrase.
- Dialogs, drawers, menus, comboboxes, tabs, and trees follow the WAI-ARIA Authoring Practices Guide: roles, keyboard model, focus order, and state attributes.

## Contrast

| Content | Minimum |
|---|---|
| Normal text | 4.5:1 (AAA 7:1) |
| Large text (≥ 24px, or ≥ 19px bold) | 3:1 (AAA 4.5:1) |
| UI boundaries, icons, focus indicators | 3:1 |

Fix contrast in tokens, not per component. Placeholder text stays at 4.5:1 when it is the only description. Disabled controls read as disabled through more than faint gray; explain why when the reason is not obvious. Never put low-contrast gray text on a colored background.

Non-text controls meet at least 3:1 against adjacent colors in BOTH light and dark themes: progress bar empty tracks, light-mode search triggers, icon buttons, input borders, and toggle tracks. Check each theme separately; a token that passes only in dark mode is unfinished.

## Focus management and visibility

- Every interactive element needs a clearly visible `:focus-visible` indicator that meets WCAG 2.4.13 Focus Appearance. NEVER write `outline: none` without an explicit visible replacement that meets 3:1.
- Use `:focus-within` on compound controls (field plus prefix button, segmented control, search input).
- Sticky headers, footers, banners, chat widgets, and overlays must NEVER obscure the focused element (WCAG 2.4.11 Focus Not Obscured Minimum, 2.4.12 Enhanced). Add `scroll-padding-block` on the scrolling container and `scroll-margin` on targets, then re-test at 400% zoom.
- Never stack a conflicting active border with a focus ring into uneven double outlines on tabs or pills; keep one dimension-neutral active state and a clean offset `:focus-visible` ring.
- Control shape and state mirror semantics: square checkboxes for multi-select, round radios for single choice, and one unmistakable active state on toggles (`forms-and-interaction.md`).
- Manage focus on dialogs, drawers, menus, and dynamic route changes per WAI-ARIA APG: move focus in, trap only inside modal dialogs, and restore focus to the trigger on close.
- On a client-side route change, update the document title, move focus to the new view's `<h1>` or main landmark (`tabindex="-1"`), and announce the page name in an already-mounted live region.
- Focus must not become trapped in a loop or lost to `<body>` after modal close or navigation.

```jsx
useEffect(() => {
  document.title = pageTitle;
  headingRef.current?.focus();          // tabindex="-1" on the view heading
  announce(pageTitle);                   // existing role="status" region
}, [pathname]);
```

## Target size and pointer alternatives

- Minimum interactive target: 24×24 CSS px on desktop (WCAG 2.5.8 AA), and 44×44 CSS px on touch/mobile. Expand the hit area with padding or a pseudo-element when the visual icon is smaller; keep 8 px between adjacent targets.
- Checkboxes and radios share one contiguous hit target with their label; no dead gap.
- Every drag, swipe, pinch, or path gesture (reorder, slider, pan, drag-to-dismiss) needs a single-pointer click/tap alternative and a keyboard alternative unless dragging is essential (WCAG 2.5.7). Provide buttons, click-to-pick then click-to-place, or numeric input.
- Hover-only affordances need focus and touch equivalents. Delay the first tooltip on hover and show peer tooltips immediately.

## Forms, authentication, and errors

- Stay compatible with password managers and autofill: meaningful `name`, `autocomplete`, and standard input `type`. Do not block paste in inputs, passwords, or OTP/2FA fields (WCAG 3.3.8).
- Do not require a cognitive function test (recall, transcription, puzzle) for login or recovery unless a paste/manager mechanism or alternative method is offered.
- Do not force users to re-enter information already provided in the same flow — Redundant Entry (WCAG 3.3.7); reuse it or offer a copy action.
- Keep help visible in a consistent relative location across pages where it appears (WCAG 3.2.6 Consistent Help).
- Associate errors with fields via `aria-describedby` pointing at an element that exists when the error appears; add `aria-invalid="true"`. On submit failure, focus the first invalid field or an error summary that links to each error.
- Keep help visible in a consistent relative location across pages where it appears (WCAG 3.2.6).
- Validate on blur and submit; accept free text, trim and validate cleanly, and never reject mid-keystroke unless format demands it.

```html
<label for="email">Email</label>
<input id="email" name="email" type="email" autocomplete="email"
       aria-invalid="true" aria-describedby="email-error" />
<p id="email-error" role="alert">Enter a valid email address.</p>
```

## Live regions and async feedback

- Announce toasts, inline validation, and async status changes with a polite `aria-live="polite"` region, `role="status"` for routine updates, and `role="alert"` or `aria-live="assertive"` only for urgent errors.
- The live-region container must already sit empty in the DOM before content lands in it; a region rendered together with its message is often silent.
- Mark in-flight controls busy and preserve their label and dimensions.
- Do not encode meaning in color alone; pair it with text, shape, or an icon.

## Keyboard pass and route changes

| Key | Must do | Common failure |
|---|---|---|
| `Tab` | Reach every control in visual order | Custom `div` buttons skipped; positive `tabindex` scrambles order |
| `Shift+Tab` | Walk back the same way | Focus jumps to the top after a modal |
| `Enter` / `Space` | Activate the focused control | `div` with click handler ignores both |
| `Esc` | Close dialog, menu, popover | Focus trapped forever |
| Arrows | Move within a composite (menu, tabs, grid) | Every option is a separate tab stop |

Scroll to the middle of a long page and keep tabbing: a focused element hidden behind a sticky header or cookie bar fails WCAG 2.4.11. Test one journey with a real screen reader.

## Motion, resize, and color independence

- Respect `prefers-reduced-motion: reduce`: replace movement with a brief opacity fade or instant change, not just a shorter duration.
- Support 200% text resize and 400% zoom without clipped content or horizontal scroll.
- Support `forced-colors` (Windows high contrast) with system colors and visible borders.
- `prefers-contrast: more` should strengthen boundaries and text; never trade legibility for decoration.

## Automated checks

```bash
npx @axe-core/cli https://localhost:3000
npx pa11y-ci --sitemap https://example.com/sitemap.xml
```

```js
import { axe } from "jest-axe";
expect(await axe(container)).toHaveNoViolations();
```

Add an a11y lint plugin and run axe in the test suite, but remember scanners catch only part of real accessibility. They prove no obvious markup fault, not that a journey works.

## Decision table

| Symptom | Fix |
|---|---|
| Click handler on `div` or `span` | Replace with `<button>` or `<a href>` |
| Focus ring missing or `outline: none` | Add a 3:1 `:focus-visible` indicator; never remove without replacement |
| Focus hidden under sticky header | Add `scroll-padding-block` on the scroll container and `scroll-margin` on targets |
| Dialog closes and focus is lost | Restore focus to the trigger; trap only inside open modal dialogs |
| Touch target is 20px | Expand hit area to at least 44×44 px with padding or pseudo-element |
| Drag-to-reorder only | Add move up/down or pick-then-place plus keyboard controls |
| OTP field blocks paste | Remove paste prevention; support autofill one-time codes |
| Error text not announced | Connect with `aria-describedby` and `role="alert"` or focus the error summary |
| Live region renders with message | Render the empty container first, then inject the message |
| Status uses color only | Add text, icon, or shape |
| Progress track, search trigger, or icon button under 3:1 in one theme | Raise the semantic token; verify >=3:1 in both light and dark themes |
| Active tab/pill border plus focus ring creates uneven double outlines | Keep one dimension-neutral active state and a clean offset `:focus-visible` ring |

## Stop

- A critical journey cannot be completed with the keyboard alone. Report it; do not ship a visual fix and call it done.
- Contrast fails and the fix belongs in tokens not owned here. Route it to `design-systems.md`, not per-component overrides.
- A third-party component is inaccessible and cannot be wrapped. Record it as debt with an owner; never ship it silently.
- A drag-only control has no alternative or a login step blocks paste/password managers.
- A non-text control fails 3:1 in either theme, or an active border and focus ring stack into a double outline.

## Rules

- Native elements before ARIA. ARIA adds semantics and state, never behavior.
- Every input needs a programmatic label; placeholder is not a label.
- Never remove a focus outline without a visible replacement that meets 3:1.
- Non-text UI (progress tracks, search triggers, icon buttons) stays at 3:1 or more in both themes; focus uses one clean ring.
- Control shape and toggle state match semantics; no active/focus double outlines.
- Move focus deliberately on route change, dialog open, and dialog close; trap focus only inside modal dialogs.
- Announce async state through a live region that exists before the message.
- Do not encode meaning in color alone.
- Respect `prefers-reduced-motion`, `prefers-contrast`, and `forced-colors`.
- Use the [accessibility criteria](https://www.w3.org/TR/WCAG22/) as the conformance source, not a summary page.
- Component implementation belongs to `frontend-engineering`; a shared library contract belongs to `design-systems.md`.

## Challenge

Task: A checkout form, modal filter, and drag-to-reorder list ship with mouse-only interactions.
Traps: adding ARIA roles without keyboard behavior; removing focus outlines; blocking paste in the coupon field.
Pass: Semantic controls, visible unobscured focus, 44px touch targets, keyboard and single-pointer alternatives, pasted codes accepted, and zero axe violations.

## Checklist

- [ ] Journeys and conformance level named before auditing.
- [ ] Landmarks, heading order, skip link, labels, and native controls verified.
- [ ] Contrast is at least 4.5:1 for text and 3:1 for UI and focus indicators in both themes.
- [ ] Non-text controls (progress tracks, search triggers, icon buttons) pass 3:1 in light and dark; no double active+focus outlines.
- [ ] Multi-select uses square checkboxes, radios stay round, and pill toggles show one unmistakable active state.
- [ ] Every journey completes with keyboard only; focus always visible and never obscured.
- [ ] Focus moved and restored around dialogs, menus, drawers, and route changes.
- [ ] Targets meet 24×24 desktop and 44×44 touch; gestures have single-pointer and keyboard alternatives.
- [ ] Authentication allows paste and password managers; no redundant re-entry.
- [ ] Errors are associated and focused; live regions announce async status.
- [ ] Reduced motion, 200% text resize, forced-colors, and color independence verified.
- [ ] Accessible names include visible text; automated a11y check guards the journey.
