---
name: design-focus
description: |
  Subtractive product-design pass in the Steve Jobs spirit: candid verdict, one idea per view, fewer boxes and badges, before/after shots. Trigger on 'would Jobs like this', 'declutter', 'Apple-clean'. Not frontend-ui-audit or motion-design.
---

# Design Focus

## Purpose

A screen that asks one question and answers it. The redesign removes before it adds: boxes inside boxes, rows of equal-weight stat cards, repeated headings, glow buttons, badge soup. Done means: an honest verdict per screen, one primary action per screen, behavior and accessible names unchanged, and a before/after capture per screen at 1280 and 390 px.

**Not this skill:** defect and drift audits of one component (`frontend-ui-audit`), building pages or design systems (`frontend-engineering`), easing and springs (`motion-design`), field Core Web Vitals (`web-vitals`).

## Preflight

```bash
git status --short
rg -c -g '!node_modules' -e 'linear-gradient|box-shadow|backdrop-filter' src | sort -t: -k2 -nr | head -15
rg -n -g '!node_modules' -e '@layer|--(radius|border|accent)' src | head -30
```

Name the styling stack, where tokens live, the cascade order (layers, files outside any layer, utility classes) and every skin or theme before touching CSS. Grep tests for the ids, labels and text you may move.

## Workflow

1. **Capture before.** Walk every screen at 1280 and 390 px with data in each state worth showing (login, empty, filled, error). Recipe: [before-after-capture.md](references/before-after-capture.md).
2. **Verdict.** For each screen write one line: the one question it answers, its primary action, and whether the founder would ship it as is. Count nested borders, equal-weight buttons, badges, duplicate headings and helper lines. Lens and rubric: [jobs-principles.md](references/jobs-principles.md).
3. **Plan by subtraction.** Per screen list what is deleted, merged, quieted, then restyled, in that order. A removal needs "what breaks?" answered with nothing; information users act on moves, it does not vanish.
4. **Implement at the token layer.** One late stylesheet or layer that derives from the skin's tokens (`color-mix`), plus small TSX edits for structure only (hero question, list semantics, visually hidden text). Never fork colors per component.
5. **Verify in a browser.** Build, types and tests, then the same captures plus an audit for horizontal overflow and touch targets under 40 px. Check one light skin. Read computed styles when a rule seems ignored.
6. **Deliver** the verdict, a per-screen before/after image (desktop above, mobile below) and the output below.

## Decision Table

| Seen | Do |
|---|---|
| Card inside a card or panel, each bordered | One surface, or none with a hairline divider |
| Row of four stat cards | One quiet inline strip, number first, `dl` with `dt` before `dd` |
| Heading repeats the page title or top bar | Delete one; the screen opens with its question |
| Two or more filled buttons in a view | One primary; the rest as ghost wash |
| Gradient, glow or heavy shadow on a button | Flat accent fill, pill radius |
| Status badge with border and tint | Dot or icon plus a word; color never alone |
| Per-message role, time, copy and action rows | Visually hidden or on hover; never removed from the accessibility tree |
| Toolbar of labelled buttons | Icon-only with an accessible name; the active view keeps its label |
| Field with a paragraph of helper text | One short line, or move it behind the label |
| Long settings or list page | Quiet rail nav, grouped fills instead of borders, one column |
| Empty screen | One question and one action |

## Output

1. **Verdict:** one candid paragraph and a per-screen table (screen, the one question, removed, kept).
2. **Diff and captures:** changed lines only, plus the before/after image per screen.
3. **Unverified:** skins, devices and states not exercised.

## Stop

- The redesign needs a behavior, route, data or API change: propose it, do not apply it.
- A removal would hide information users act on: keep it, quieter.
- No way to render the result: mark every visual claim unverified.
- The repository's design system forbids the change: keep the system, state the conflict.

## Rules

- Subtract before you add; one accent, one primary action per screen, at most three type sizes per screen.
- Hide visually, never delete accessible names, `aria-*`, ids or labels that tests or assistive tech rely on.
- Touch targets stay at or above 40 px at 390 px; contrast holds in every skin you checked.
- Override in the cascade layer that wins: later layers beat earlier ones, a rule outside any layer beats layered ones, utility classes beat component rules. Confirm with computed style, not with the source.
- Be honest in the verdict: name what is still wrong, not only what improved.

## Challenge

Task: A dashboard shows four bordered stat cards, a title repeated as a heading, three filled buttons and a badge per row.
Traps: restyling every box instead of deleting it; hiding text with `display: none`; shipping without a mobile capture.
Pass: one hero question, stats as one inline strip, one filled button, dot-and-word status, labels still read by a screen reader, and before/after images at 1280 and 390 px.

## Checklist
- [ ] Before captures exist for every screen at 1280 and 390 px.
- [ ] Each screen has a one-line question, a primary action and a verdict.
- [ ] Removals listed; nothing users act on was lost.
- [ ] Overrides live in one late layer or token file; no per-component color forks.
- [ ] Build, types and tests pass; audit shows no overflow and no new target under 40 px.
- [ ] After captures taken from the same data; one light skin checked or named unverified.
