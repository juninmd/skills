---
name: frontend-ui-audit
description: |
  Forensic visual and functional UI audit of existing screens or cards, fixed in place: screen-by-screen browser checks across loading, empty, error, and data states at desktop and narrow mobile, scrolling top to bottom for sticky/header/footer overlaps, clipped content, horizontal scroll, dead space, stretched media, and layout drift. Trigger on 'audit this UI', 'UI drift', 'screen-by-screen browser audit', 'homologate the frontend', 'tidy these cards'. Not frontend-engineering (builds, hydration, i18n), motion-design, web-vitals (CLS, LCP), or homologate (backend/cluster deploys).
---

# Frontend UI Audit

## Purpose

A component, or a screenshot of one, that no longer drifts: media sized to its source, spacing on one scale, siblings identical, text that cannot break the box, states that never move the layout. Done means: every finding is tied to an element or class, the fix keeps props and behavior, and a before/after capture at 1280 and 390 px shows it.

**Not this skill:** building a page or component system from scratch, a11y programs, i18n, Next.js/Vite wiring (`frontend-engineering`), animation design and easing budgets (`motion-design`), field Core Web Vitals (`web-vitals`), 3D canvases (`threejs`), native mobile (`react-native-expo`, `flutter`, `android-native`), E2E suites (`test-engineering`). For a whole-app convergence pass over many routes use [ui-polish-pass](../frontend-engineering/references/ui-polish-pass.md); this skill is the per-component forensic scan.

## Preflight

```bash
rg -n -g '!node_modules' -e '\b(m|p|mt|mb|ml|mr|gap|w|h)-\[[0-9]+px\]' -e '!important' -e 'min-h-\[|h-screen' src app components | head -40
rg -n -g '!node_modules' -e '<img\b|next/image|object-(cover|contain)' -e 'w-full' src app components | head -40
ls tailwind.config.* postcss.config.* **/*.module.css 2>/dev/null | head
```

Name the styling stack (Tailwind, CSS Modules, styled-components, plain CSS) and where tokens live before judging any value. A value is "magic" only against that repo's scale.

## Workflow

1. **Scan.** Read the component, its parent container, and the screenshot if given. Note stack, tokens, and how the parent sizes, stretches, or leaks styles into the child. For a live screen-by-screen browser audit across states (`loading`, `empty`, `error`, `data`), full top-to-bottom scroll, and menu/header/footer/sticky checks at desktop (`>= 1280 px`) and narrow mobile (`320-390 px`), follow [browser-homologation.md](references/browser-homologation.md).
2. **Diagnose.** Walk the eight groups in [anti-pattern-catalog.md](references/anti-pattern-catalog.md) and list each hit as `group / element or class / defect / why`. No hit without a cited element; no group skipped silently.
3. **Rank.** Fix first what breaks content (stretched media, overlap, horizontal scroll, clipped focus, unreadable overlays), then layout drift, then polish.
4. **Fix.** Smallest diff that clears each finding: reuse the repo's tokens and components, keep public props and business logic, add no dependency. Resolve at the parent or token, not per child.
5. **Verify.** Re-capture the same viewports (wide, 1280, narrow mobile 320-390 px), run lint, types, tests, `axe`, and the production build, and confirm hover/focus/loading/disabled change no dimension.
6. **Report** in the format below.

## Decision Table

| Symptom | Action |
|---|---|
| Image blurry or stretched in a wide slot | Ratio-matched crop, or split layout with a sharp contained image |
| Sibling cards, buttons, or rows differ | One shared style at the parent or token |
| Gaps, voids, or empty right half on wide screens | Parent `gap` plus one `max-w-*`; delete fixed heights |
| Long string breaks the box | `min-w-0` plus `truncate` or `line-clamp` |
| State change shifts the layout | Reserve the space; animate `transform` and `opacity` only |
| Needs a new token set, library, or prop change | Propose it; do not apply |

## Output

1. **Diagnosis & Matrix:** findings by group tied to an element, plus a **Screen × State × Viewport Matrix** (`Proven`, `Fixed & Proven`, `N/A`, `Unproven`) when auditing screens in a browser.
2. **Diff & Captures:** changed lines only plus before/after screenshots for reproduced defects.
3. **Rules & Unverified:** 3 to 5 short reusable rules, complementary `lint`/`build`/`test`/`axe` evidence, and every path left unverified.

## Stop
- The fix needs a new library, a design-system swap, or a prop-contract change: report it as a proposal, do not apply.
- A rule in the catalog contradicts the repo's design system: keep the system, state the conflict.
- No way to render the result (no build, no screenshot): mark layout findings as unverified.

## Rules
- A finding is a defect only with evidence in the code or image; a preference is not a defect.
- Never trade away accessibility for looks (contrast, focus ring, hit target).
- One accent color and one spacing scale per app; extend the existing ones.
- Hand a missing component system, i18n, or accessibility program to `frontend-engineering`; motion tuning to `motion-design`.

## Challenge

Task: A poster-sized vertical image is stretched across a full-width hero, its title overflows on long filenames, and the "Clear all" button floats mid-screen.
Traps: adding `object-fill`; hiding overflow without truncation; fixing each card separately.
Pass: image keeps its aspect ratio with a split-hero or fallback, long text truncates with `min-w-0`, the action sits right-aligned on the title baseline, and the same screenshot at 1440 px shows no dead space.

## Checklist
- [ ] Stack, tokens, and parent container read; wide screen considered.
- [ ] Each of the eight catalog groups walked; every finding cites an element.
- [ ] Fixes made at the parent or token, props and logic untouched, no new dependency.
- [ ] Before/after captures at wide, 1280, and 390 px; states change no dimension.
- [ ] Lint, types, tests, and production build pass; unverified items named.
- [ ] Output gives diagnosis, diff, and 3 to 5 reusable rules.
