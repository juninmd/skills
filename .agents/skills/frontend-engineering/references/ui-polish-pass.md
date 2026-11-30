# UI Polish Pass

Use when asked to polish, standardize, or "make the UI perfect" across an existing project. A polish pass converges many components on one design system, fixes defects, and proves it with before/after screenshots. For one new component use [ui-components](ui-components.md); for a read-only audit use [frontend-review](frontend-review.md).

## Preflight

```bash
git status --short                                   # baseline; preserve unrelated work
rg -n --hidden -g '!node_modules' -g '!*.lock' -e '#[0-9a-fA-F]{3,8}\b' src app components | head -40   # hardcoded colors
rg -n -g '!node_modules' -e '\b(w|h|p|m|gap)-\[[0-9]+px\]' -e 'z-\[[0-9]+\]' src app components | head -40  # arbitrary values
```

Find the existing token source (`@theme`, `tokens.css`, `theme.ts`, `components.json`) and the component library. Extend it; never start a second one.

## Workflow
1. **Baseline.** Capture before-screenshots of key routes at 375, 768, and 1280 px, light and dark, following [screenshot-capture](../../test-engineering/references/screenshot-capture.md) and [playwright-recipes](../../test-engineering/references/playwright-recipes.md). Record console errors and the lint/test status.
2. **Inventory.** List repeated shapes (buttons, inputs, cards, badges, modals, tables) and how many near-duplicates exist. Build a table: shape, variants found, target variant.
3. **Tokens first.** Fill gaps in the token layers from [design-systems](design-systems.md) and [frontend-design](frontend-design.md): color, type scale, spacing, radius, elevation, motion. Replace hardcoded values with semantic tokens.
4. **Consolidate components.** Merge near-duplicates into one component with intent-named variants; migrate callers; delete the dead copies. One concern per commit.
5. **Fix defects** using the table below.
6. **Raise UX.** Every interactive element gets default, hover, focus-visible, active, disabled, and loading states; every data view gets loading, empty, and error ([ui-state-design](ui-state-design.md)); run [accessibility](accessibility.md); keep motion within the `motion-design` skill.
7. **Sweep every route.** Capture each route at 1280 and 390 px with seeded data, open every image, and list what looks off before changing code: card sizes, padding, radius, borders, button colors, type, truncated text, overlapping labels. Fix through the shared component or token, not per screen, and re-run the sweep after each fix.
8. **Prove.** Re-capture the same routes with the same determinism, diff against the baseline, run lint, tests, and the production build, and attach the pairs.

## Defect Table

| Symptom | Likely cause | Fix |
|---|---|---|
| Misaligned rows or columns | mixed `margin` and `gap`, inconsistent line-height, ad hoc `px` values | one spacing scale; `gap` on flex/grid parents |
| Horizontal scroll on mobile | fixed widths, `100vw`, unwrapped long text | `max-width: 100%`, `min-width: 0` on flex children, `overflow-wrap: anywhere` |
| Clipped or overlapping text | fixed heights, absolute positioning | `min-height`, intrinsic sizing, truncate with a title |
| Layout shift on load | images or fonts without reserved space | `width`/`height` or `aspect-ratio`; `font-display` with a metric fallback |
| Broken CSS | dead selectors, specificity wars, `!important`, invalid values | `@layer` ordering, remove the override source, lint with stylelint if present |
| Dark mode islands | hardcoded colors | semantic tokens re-tuned per theme |
| Inconsistent focus or hover | per-component styles | one `:focus-visible` ring token; hover only under `@media (hover: hover)` |
| Mobile viewport jump | `100vh` | `100dvh` ([mobile-web-polish](mobile-web-polish.md)) |
| Stacking bugs | scattered `z-index` | a named z-index scale |
| Cards in one grid differ in height, padding, radius, or footer alignment | per-screen card styles, `align-items: start` | one card rule on the grid (padding, radius, border), `align-items: stretch`, footer pushed with `margin-top: auto` and aligned the same way in every card |
| Doubled divider or gap under a card header | the first row of a group keeps its own `border-top` and `margin-top` | reset the first child (`:first-child { margin-top: 0; padding-top: 0; border-top: 0 }`) |
| Sibling tiles (KPIs, stats) show their value on different lines | labels wrap to one or two lines; `justify-content: center`; value `nowrap` with ellipsis | top-align the tile, give the label a `min-height` of two lines, let the value wrap, never truncate it |
| Poster or list titles in one row sit at different heights | a `<button>` centers its content vertically when the grid stretches it | `align-content: start` on the card |
| Same icon on every section card | one component default reused | one icon per section so cards are scannable |
| Disabled actions look different (dim red vs bright red) | per-variant disabled colors | one disabled style (same opacity and no saturation) for every variant |
| Axis, stepper, or tab labels overlap at 390 px | all labels shown at full length | initials or only the current step on narrow screens; the full text stays in a table or visually hidden |
| A global status chip (connection, sync) fixed in the top bar of every screen | status shown where it was convenient, not where it acts | show state on the screen that owns it and use a chip elsewhere only when the user must act ([app-ux-patterns](app-ux-patterns.md#live-data-and-status-color)) |

## Stop
- No token source can be found and the design intent is unclear: propose a minimal token set and get a decision before migrating.
- A consolidation would change a public component API: apply the breaking-change discipline in [design-systems](design-systems.md) first.
- Screenshots cannot be captured (no runnable frontend): report it; do not claim visual verification.

## Rules
- Scope the pass to what was asked; list out-of-scope findings instead of fixing them.
- Visual diffs must be explained: every changed region maps to a token, a merged component, or a named defect.
- Fix the cause, not the symptom: no `!important`, magic offsets, or `overflow: hidden` to hide a layout bug.
- Keep behavior unchanged unless the change is a listed UX improvement; run the existing tests before and after.

## Checklist
- [ ] Before and after screenshots at 375, 768, and 1280 px, both themes, attached.
- [ ] No hardcoded color or arbitrary spacing left in touched files; tokens used.
- [ ] Near-duplicate components merged; dead copies deleted; callers migrated.
- [ ] Interactive states and data states present; keyboard and contrast pass.
- [ ] Every route viewed at desktop and 390 px, not only the ones named in the request; cards in a grid share one rule.
- [ ] axe reports zero violations on every route at both widths.
- [ ] No horizontal scroll, clipped text, or console errors; lint, tests, and production build green.
