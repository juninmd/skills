# Forms, Touch, State, and Platform Theming

## Contents
- Form ergonomics
- Touch and scroll discipline
- Touch chrome and control semantics
- URL and state architecture
- Destructive actions and optimistic UI
- Dark mode and native controls
- Hydration safety
- Localization and Intl
- Decision table
- Stop and rules
- Checklist

Use with `ui-states.md` for state modeling and `accessibility.md` for semantic and assistive technology requirements.

## Form ergonomics

- Use accurate input `type` (`email`, `tel`, `url`, `number`, `search`, `password`) and `inputmode` (`decimal`, `numeric`, `tel`, `email`, `url`, `search`). Disable `spellcheck` on emails, usernames, codes, and tokens.
- Keep mobile input font size at `16px` or more so iOS does not auto-zoom. NEVER disable pinch zoom with `user-scalable=no` or `maximum-scale=1`.
- Keep submit buttons enabled until submission starts. Allow submitting incomplete forms so validation errors surface inline next to fields, then focus the first invalid field.
- Accept free text and validate or trim cleanly rather than blocking typing mid-keystroke.
- Checkboxes and radios: label and control share one contiguous hit target with no dead gap.
- Enter submits single-line forms; `Cmd/Ctrl + Enter` submits `<textarea>` forms. Preserve user input across errors and retries.
- Warn before navigating away when there are unsaved changes.
- Match input `name` and `autocomplete` for password managers and autofill; never block paste.

```tsx
<form onSubmit={handleSubmit} noValidate>
  <label htmlFor="email">Email</label>
  <input
    id="email"
    name="email"
    type="email"
    inputMode="email"
    autoComplete="email"
    spellCheck={false}
    aria-invalid={Boolean(errors.email)}
    aria-describedby={errors.email ? "email-error" : undefined}
  />
  {errors.email ? <p id="email-error" role="alert">{errors.email}</p> : null}
  <button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Save email"}</button>
</form>
```

```css
input, select, textarea { font-size: 16px; }
@media (min-width: 768px) {
  input, select, textarea { font-size: 14px; }
}
```

## Touch and scroll discipline

- Apply `touch-action: manipulation` on interactive controls to remove double-tap zoom delay; use `touch-action: none` or `pan-y` only on active drag surfaces.
- Use `overscroll-behavior: contain` inside modals, drawers, and scrollable sheets so scroll does not leak to the background page.
- During drag interactions, disable text selection and mark non-target regions appropriately; use pointer capture and handle `pointercancel`.
- Delay the first tooltip on hover; show subsequent peer tooltips immediately.
- Use `autoFocus` sparingly: only on a desktop single primary input, and avoid it on mobile where it pops the virtual keyboard unexpectedly.
- Wrap `:hover` styles in `@media (hover: hover) and (pointer: fine)` to avoid sticky hover on touch devices.

```css
button, a, [role="button"] { touch-action: manipulation; }
.sheet, .modal-scroll { overscroll-behavior: contain; }
```

## Touch chrome and control semantics

- Hide desktop keyboard-shortcut keycaps (`⌘K`, `Ctrl+K`, `/`, `Esc`, `↑↓`, `Enter`) and command-palette glyph buttons (`⌘`) under `@media (pointer: coarse)` and mobile viewports. On touch, dialogs and command palettes still need an explicit dismiss button (`×` or Close, accessible name, at least 44×44 px) inside the surface instead of relying on an `Esc` keycap.
- Keep search and input placeholders concise, or shorten them on narrow viewports, with `text-overflow: ellipsis` so placeholders never clip mid-character at 375–390 px. Placeholders remain hints and never replace a visible label.
- Multi-select filter options use square checkbox indicators, never circular radio-like markers; circular radios stay single-choice.
- Avoid ambiguous single-pill toggle labels that show both states at once (such as `desc / asc`) without making the active direction unmistakable. Use a segmented control, a label that states the active direction, and matching `aria-pressed` or selected state.
- Settings rows with a toggle switch keep the label and description on the left and the switch aligned right on the same row at every width; never drop the switch onto an orphan blank row on mobile. Set `min-width: 0` on the text and `flex-shrink: 0` on the switch.
- Search autocomplete and quick-filter popovers sit on an opaque elevated surface anchored to the input; never let them sit translucently over or awkwardly slice a page heading.

```css
@media (pointer: coarse) { .keycap, .command-glyph { display: none; } }
.input::placeholder { text-overflow: ellipsis; }
.settings-row { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.settings-row__text { min-width: 0; }
.settings-row__switch { flex-shrink: 0; }
.multi-select input[type="checkbox"] { border-radius: 4px; }
```

## URL and state architecture

- Reflect shareable UI state in the URL query or route: filters, search, tabs, sort order, pagination, selected panel, and open detail drawer. Deep links and Back/Forward navigation must restore the view and scroll position.
- Keep server state in the framework's data layer or query cache; keep local UI state local; use one discriminated union for view status instead of contradictory booleans (`ui-states.md`).
- Use optimistic UI only where safe: snapshot before mutating, reconcile on server response, roll back cleanly with visible feedback on failure.
- Cancel stale requests with `AbortController` or request keying so older responses cannot overwrite the current view.

## Destructive actions and optimistic UI

- Confirm destructive actions with the target named, or provide a clear Undo window. Never destroy user data silently on a single click; prefer Undo where practical.
- A destructive or completing action may use swipe-to-confirm only when a keyboard and screen-reader activation path exists too.
- Disable a control only when the reason is clear and measurable; otherwise keep it enabled and explain inline.

## Dark mode and native controls

- Set `color-scheme: light dark` (or `dark`) on `:root` or `<html>` so scrollbars, form controls, and native dialogs match the theme.
- Keep `<meta name="theme-color">` synced with the active surface color.
- Explicitly style native `<select>` background and text colors so Windows dark mode does not render unreadable dropdowns.
- Apply theme choice before first paint (inline script or `data-theme` on `<html>`) to avoid a flash; follow `prefers-color-scheme` by default.

```css
:root { color-scheme: light dark; }
select {
  background-color: var(--surface);
  color: var(--ink);
  border: 1px solid var(--line);
}
```

## Hydration safety

- Never hardcode date, time, number, or currency formats; use `Intl.DateTimeFormat`, `Intl.NumberFormat`, `Intl.RelativeTimeFormat`, `Intl.ListFormat`, and `Intl.Collator`.
- Guard client-only values (timezones, locale-dependent dates, viewport sizes, `Math.random`, `crypto`, `localStorage`, `window`) against SSR/hydration mismatches: format on one side, pass server-generated values down, or read after mount and render a deterministic placeholder.
- Avoid blank-patching with `suppressHydrationWarning` unless truly unavoidable on a leaf element; never put it on a parent.
- Wrap brand names, code identifiers, and technical tokens with `translate="no"` where auto-translation could corrupt them.

```tsx
const formatter = new Intl.DateTimeFormat(locale, {
  dateStyle: "medium",
  timeZone: "UTC",
});
```

## Localization and Intl

- Use BCP 47 locale tags (`pt-BR`, `es-419`) and explicit `timeZone`. Store instants in UTC; currency comes from the data, not the viewer's locale.
- Use logical CSS properties (`margin-inline-start`, `padding-inline-end`, `inset-inline-start`) and mirror directional icons in RTL.
- Budget for text expansion: allow 30–40% longer strings and never fixed-width buttons around translated labels.
- Details and ICU message patterns: `web-i18n.md`.

## Decision table

| Symptom | Fix |
|---|---|
| Mobile browser zooms when focusing an input | Set input font size to at least 16px; never disable pinch zoom |
| Submit is disabled until every field is touched | Keep it enabled; validate on submit and focus the first invalid field |
| Error banner above the form only | Render inline field errors and focus the first invalid field |
| Password or OTP paste blocked | Remove paste prevention; support autocomplete and password managers |
| Tapping a checkbox misses | Make the label and control one contiguous hit target |
| Swipe-to-delete only | Add a button or menu action with keyboard support and a confirmation or undo |
| Filters reset on reload or Back | Reflect tab, filter, sort, pagination, and selection in the URL |
| Scroll leaks from a drawer to the page | Add `overscroll-behavior: contain` |
| Hover style sticks after tap | Scope hover to `@media (hover: hover) and (pointer: fine)` |
| Dropdown unreadable in Windows dark mode | Style native `<select>` background and text; set `color-scheme` |
| Date shifts between server and client | Format with explicit locale and timezone on one side |
| Unsaved changes vanish on navigation | Warn before unload or route change and preserve drafts |
| Keycaps or command glyph appear on touch | Hide under `@media (pointer: coarse)`; add 44px dismiss button in dialogs/palettes |
| Placeholder clips mid-character at 375–390px | Shorter responsive copy plus `text-overflow: ellipsis` |
| Multi-select options render circular indicators | Square checkboxes for multi-select; circles only for single-choice radios |
| Single-pill toggle shows `desc / asc` with no clear active direction | Visible active state plus `aria-pressed`/selected state |
| Settings switch drops below its label on mobile | Keep label left and switch right on one flex row |
| Autocomplete popover slices a heading | Opaque elevated surface anchored below the input |

## Stop

- Pinch zoom is disabled or mobile inputs trigger auto-zoom.
- A form blocks paste, destroys user input on error, or discards unsaved work when the user navigates away.
- Shareable view state lives only in component memory and breaks Back/Forward.
- Destructive actions fire before the user confirms or has an undo window.
- Hydration warnings are suppressed on a parent or fixed by blanking content.
- Touch dialogs rely on an `Esc` keycap instead of a visible >=44px dismiss control.
- Multi-select options mimic radios, settings switches orphan onto an empty row, or a pill toggle hides which direction is active.

## Rules

- Preserve user work across errors, retries, navigation, and session refresh.
- Validate on blur and submit; re-validate on the server regardless of client checks.
- Keep one action name across button, pending label, toast, and history.
- Touch surfaces hide desktop shortcut chrome and always show a visible dismiss control.
- Placeholders are hints, never labels, and never clip mid-character; control shape and active state match semantics.
- Use the `Intl.*` APIs instead of hand-built formats.
- Native controls remain keyboard, screen reader, and password-manager compatible.
- Hand visual polish to `frontend-ui-audit`, motion timing to `motion-design`, and URL routing contracts to the framework guide.

## Checklist

- [ ] Input types, `inputmode`, `spellcheck`, autocomplete, and 16px mobile fonts set.
- [ ] Submit stays enabled; inline errors focus the first invalid field; input preserved on error.
- [ ] Paste works in passwords and OTP fields; no pinch-zoom disabling; unsaved changes warn.
- [ ] Checkbox and radio labels share one contiguous hit target.
- [ ] Enter and Cmd/Ctrl+Enter submit correctly.
- [ ] Touch, overscroll, drag selection, tooltip delay, and autofocus behavior verified.
- [ ] Coarse-pointer keycaps/glyphs hidden; dialogs/palettes expose a >=44px dismiss button.
- [ ] Placeholders are concise/ellipsized at 375–390px; multi-select uses square checkboxes; pill toggles show one unmistakable active direction.
- [ ] Settings switches stay aligned right on the same row on mobile; autocomplete popovers are opaque and never slice headings.
- [ ] Shareable state lives in the URL; stale responses cannot overwrite the view.
- [ ] Destructive actions confirm or offer Undo; optimistic updates roll back visibly.
- [ ] `color-scheme`, `theme-color`, native `<select>`, and theme flash are handled.
- [ ] Hydration is deterministic and dates, numbers, and lists use `Intl.*`.
