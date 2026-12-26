---
name: frontend-ui-audit
description: |
  Audit, declutter, redesign screens, cards, components: browser checks, states, mobile scroll, sticky overlaps, dead space, ghost styles, overrides, focus, layout drift, premium minimal boxes, badges, glow, accent, primary, dashboard, verdict, screenshot. Trigger on 'audit this UI', 'UI drift', 'homologate the frontend'. Not frontend-engineering, motion-design, web-vitals.
---

# Frontend UI Audit and Redesign

## Purpose

A screen that no longer drifts and asks one question. The audit finds defects tied to an element or class; the redesign removes before it adds: nested boxes, equal-weight stat cards, repeated headings, glow buttons, badge soup. Done means: an honest verdict per screen, one primary action per screen, behavior and accessible names unchanged, every finding fixed at the parent or token, and before/after captures at desktop and mobile plus light/dark when supported.

**Not this skill:** building a page or component system from scratch, a11y programs, i18n, Next.js/Vite wiring (`frontend-engineering`); animation design and easing budgets (`motion-design`); field Core Web Vitals (`web-vitals`); 3D canvases (`threejs`); native mobile (`react-native-expo`, `flutter`, `android-native`); E2E suites (`test-engineering`). For a whole-app convergence across many routes use [ui-polish-pass](../frontend-engineering/references/ui-polish-pass.md); this skill owns the per-component forensic scan and the per-screen declutter pass.

## Preflight

```bash
git status --short
rg -n -g '!node_modules' -e '\b(m|p|mt|mb|ml|mr|gap|w|h)-\[[0-9]+px\]' -e '!important' -e 'min-h-\[|h-screen' src app components | head -40
rg -n -g '!node_modules' -e '<img\b|next/image|object-(cover|contain)' -e 'min-w-0|truncate|line-clamp' src app components | head -40
rg -c -g '!node_modules' -e 'linear-gradient|box-shadow|backdrop-filter|border-[lr]-[2-9]' src | sort -t: -k2 -nr | head -15
rg -n -g '!node_modules' -e '@layer|--(radius|border|accent|surface|ink)' src | head -30
ls tailwind.config.* postcss.config.* **/*.module.css 2>/dev/null | head
```

Name the styling stack (Tailwind, CSS Modules, styled-components, plain CSS), where tokens live, the cascade order (layers, unlayered rules, utilities), and every skin or theme before judging any value. A value is "magic" only against the repository's own scale. Grep tests for ids, labels, and text that a restructure must not break.

## Workflow

1. **Capture before.** Walk every screen at desktop (`1280×800`) and narrow mobile (`390×844`, also `320×667`, with touch/coarse-pointer emulation), in light and dark themes when supported, with seeded data in each state worth showing (`data`, `loading`, `empty`, `error`, plus empty and single-page results). Scroll top to bottom for sticky overlaps, dead space, horizontal scroll, and clipped text. Recipe: [declutter-pass.md](references/declutter-pass.md).
2. **Diagnose.** Read the component, its parent container, and the capture. Walk the nine groups in [anti-pattern-catalog.md](references/anti-pattern-catalog.md) and the visual-QA guardrails plus browser checks in [browser-homologation.md](references/browser-homologation.md). Record each hit as `group / element or class / defect / why`; no hit without a cited element and no group skipped silently.
3. **Verdict and subtract.** For each screen write one line: the one question it answers, its primary action, and whether it would ship as is. Count nested borders, equal-weight buttons, badges, duplicate headings, and helper lines. List what is deleted, merged, quieted, then restyled, in that order; a removal must answer "what breaks?" with nothing. Information users act on moves, it does not vanish.
4. **Rank and fix.** Fix first what breaks content (stretched media, overlap, horizontal scroll, clipped focus, unreadable overlays), then layout drift, then polish. Use the smallest diff that clears each finding at the parent or token: reuse tokens and components, keep public props and business logic, add no dependency. Resolve colors with token steps or `color-mix()`, not per-component forks; respect cascade layer order and confirm with computed style.
5. **Verify in a browser.** Re-capture the same viewports, themes, states, and scroll positions. Run keyboard-only pass, `axe`, overflow check (`scrollWidth <= innerWidth + 1`), touch-target audit (no new target under 44 px on mobile; 24×24 desktop minimum), the visual-QA guardrails table in [browser-homologation.md](references/browser-homologation.md), lint, types, tests, and the production build. Confirm hover/focus/loading/disabled change no dimension and console/network stay clean.
6. **Report** in the format below, with a per-screen before/after image (desktop above, mobile below) and every unverified state, skin, or device named.

## Decision Table

| Symptom | Action |
|---|---|
| Image blurry or stretched in a wide slot | Ratio-matched crop, or split layout with a sharp contained image |
| Sibling cards, buttons, or rows differ | One shared style at the parent or token |
| Gaps, voids, or empty right half on wide screens | Parent `gap` plus one `max-w-*`; delete fixed heights |
| Long string breaks the box | `min-w-0` plus `truncate` or `line-clamp`; full text accessible |
| State change shifts the layout | Reserve the space; animate `transform` and `opacity` only |
| Card inside a card or panel, each bordered | One surface, or none with a hairline divider |
| Row of four equal stat cards | One quiet inline strip, number first, `dl` with `dt` before `dd` |
| Heading repeats page title or top bar | Delete one; the screen opens with its question |
| Two or more filled buttons in a view | One primary; the rest as ghost or outline |
| Gradient, glow, or heavy shadow on a button | Flat accent fill, role-based radius |
| Status badge with border and tint | Dot or icon plus a word; color never alone |
| Per-message role, time, copy, action rows | Visually hidden or on hover; never removed from the accessibility tree |
| Toolbar of labelled buttons | Icon-only with accessible names; active view keeps its label |
| Field with a paragraph of helper text | One short line, or move it behind the label |
| Long settings or list page | Quiet rail nav, grouped fills instead of borders, one column |
| Empty screen | One question and one action |
| Needs a new token set, library, or prop change | Propose it; do not apply |

## Output

1. **Diagnosis and Matrix:** findings by group tied to an element, plus a **Screen × State × Viewport × Theme Matrix** (`Proven`, `Fixed & Proven`, `N/A`, `Unproven`) when auditing in a browser.
2. **Verdict and diff:** one candid paragraph and per-screen table (screen, the one question, removed, kept), changed lines only, and before/after screenshots for reproduced defects and redesigns.
3. **Rules and unverified:** 3 to 5 short reusable rules, complementary `lint`/`typecheck`/`build`/`test`/`axe` evidence, and every path left unverified.

## Stop

- The fix needs a new library, a design-system swap, or a prop-contract change: report it as a proposal, do not apply.
- A rule in the catalog contradicts the repository's design system: keep the system and state the conflict.
- A removal would hide information users act on, or break an accessible name, `aria-*`, id, or label that tests or assistive technology rely on: keep it quieter instead.
- No way to render the result (no build, no screenshots): mark layout and visual claims unverified.

## Rules

- A finding is a defect only with evidence in the code or image; a preference is not a defect.
- Subtract before adding; one accent, one primary action per screen, at most three type sizes per screen.
- Never trade away accessibility for looks: contrast (4.5:1 text, 3:1 UI), focus rings, 44 px touch targets, and behavior stay intact.
- One accent color and one spacing scale per app; extend the existing tokens instead of forking values.
- Override in the cascade layer that wins; confirm with computed styles, not source reading.
- A clipped label, bleed-through sticky header, floating overlap, mid-word identifier break, hidden touch dismiss, or missing badge bounds is a defect at both 320–390 px and desktop.
- Be honest in the verdict: name what is still wrong, not only what improved.
- Hand missing component systems, i18n, or accessibility programs to `frontend-engineering`; motion tuning to `motion-design`; field metrics to `web-vitals`.

## Challenge

Task: A dashboard shows four bordered stat cards, a title repeated as a heading, three filled buttons, a badge per row, a poster stretched across a full-width hero, and long file names overflowing on mobile.
Traps: restyling every box instead of deleting it; hiding text with `display: none`; adding `object-fill`; hiding overflow instead of truncating text; fixing each card separately; shipping without a mobile capture.
Pass: one hero question, stats as one inline strip, one filled button, dot-and-word status, media keeps its ratio, long text truncates with `min-w-0`, labels still read by a screen reader, and before/after images at 1280 and 390 px.

## Checklist

- [ ] Before captures exist for every screen, state, viewport, and supported theme.
- [ ] Stack, tokens, cascade order, and parent containers read; every catalog group walked; findings cite elements.
- [ ] Each screen has a one-line question, primary action, verdict, and removal plan; nothing users act on was lost.
- [ ] Fixes made at parent or token; props, behavior, and accessible names untouched; no new dependency.
- [ ] Overrides live in one late layer or token file; no per-component color forks.
- [ ] Keyboard, focus visibility, axe, overflow, contrast, and 44 px touch targets verified.
- [ ] Coarse-pointer keycaps/glyphs hidden; dialogs/palettes expose >=44px dismiss; bottom nav has <=5 destinations with in-bounds badges; settings switches stay inline.
- [ ] Horizontal tab/chip strips fade/pad without clipping; pagination, breadcrumbs, and identifiers never break mid-word; placeholders truncate cleanly at 375–390px.
- [ ] Sticky headers use opaque/frosted backdrops with no bleed; floating pills/FABs/bottom bars never cover content; autocomplete popovers never slice headings; drawers are full width or full scrim.
- [ ] Pagination hidden on empty/single-page results; non-text contrast passes 3:1 in both themes; multi-select uses square checkboxes; no double outlines or ambiguous toggles; labels use consistent casing; overlays stay behind content under reduced motion.
- [ ] After captures use the same data, states, viewports, themes, and scroll positions.
- [ ] Lint, types, tests, and production build pass; unverified items named.
