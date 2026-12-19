# UI Anti-Slop Principles

## Contents
- Preflight
- Slop Ban List
- 1. Delete Text and Vague Names
- 2. One Typeface, Fewer Sizes
- 3. Spacing Scale, Proximity, Nested Corners
- 4. Color With Meaning, Layered Neutrals
- 5. One Cohesive Icon Set
- 6. Real Data and Backend Constraints
- 7. Intentional Motion on State Changes
- Decision Table
- Stop, Rules, Checklist

## Preflight
```bash
rg -n -g '!node_modules' -i 'eyebrow|pulse|glow|scroll-reveal|animate-(in|fade|slide)|from-purple|to-purple|lucide' src
rg -n -g '!node_modules' ' · |→|—' src --glob '*.{tsx,jsx,html,vue,svelte}'
rg -n -g '!node_modules' -e '--(space|radius|text|color)|rounded-|border-radius' src | head -40
```

Name the type ladder, spacing scale, radius steps, neutral ramp, and icon source before editing. Every item in the ban list is a first-pass removal; keep one only when the brief or the existing design system explicitly requires it.

## Slop Ban List

| Ban | Replace with |
|---|---|
| Eyebrow text over headings | Delete it; the heading carries its own context |
| Pulsing or pulse icons | Static state icon or plain label; pulse only for live activity |
| Glowing text | Neutral ink token plus contrast from the type ladder |
| Redundant section naming and section separators | One clear heading; whitespace or a single hairline if needed |
| Mixing serif and sans-serif in product UI | One typeface; restrict a brand serif to its named marketing slot |
| Emojis in UI chrome | Text label, or one icon from the chosen set |
| Gratuitous scroll-reveal animations | Content visible at rest; motion only on state change |
| A default generic icon pack (for example Lucide) used everywhere without intent | One deliberate icon set, or no icon where text is clearer |
| Stray purple gradients | Flat palette color with a stated role |

## 1. Delete Text and Vague Names

The first design feedback pass is always deletion: cut redundant paragraphs, explanatory copy beside a chart that already shows the trend, eyebrow labels, extra headings, and supporting fluff. Ban sneaky raw symbols: no Unicode arrows where an icon belongs, and no middle-dot metadata strings such as "Brand · 3h". Name tokens by concrete role: `button-hover`, never poetic or vague names such as `button-quiet`.

## 2. One Typeface, Fewer Sizes

Use one typeface and a tight size ladder: three steps are enough for title, heading/table text, and small text. Do not put an oversized `h1` on a minimal screen, such as a single question above a chat box. Build hierarchy with neutral color and contrast steps, not only font size and weight. If the brand uses a serif, restrict it explicitly (for example marketing `h1` only) and never let it sneak into product UI.

## 3. Spacing Scale, Proximity, Nested Corners

Enforce an explicit spacing scale; never use off-scale "close enough" values such as 18px when the scale jumps from 16 to 20. Enforce proximity: related controls and their labels group tightly, while unrelated groups separate clearly. Enforce nested corner geometry: `outerRadius = innerRadius + padding`; never reuse the same radius on nested rounded boxes.

## 4. Color With Meaning, Layered Neutrals

Use accent colors sparingly so they signal real meaning or action; no stray purple gradients and no accents outside the palette. Build clear neutral levels for hierarchy: step down one neutral level when an element shouts too loudly, and step up when contrast is too low.

## 5. One Cohesive Icon Set

Do not default to a generic icon pack everywhere, and never mix hand-drawn custom icons with an icon pack on the same surface. Size icons proportionally to adjacent text: an arrow beside text must not overpower the text. Give icon-only buttons generous clickable hit targets, even when the glyph stays small.

## 6. Real Data and Backend Constraints

Never design only with idealized best-case curves, neat numbers, and perfect user flows. Read backend code, validation limits, and database schemas so every state reflects real, messy data and real constraints: long strings, nulls, stale values, rejected input, and partial failures.

## 7. Intentional Motion on State Changes

Avoid both completely abrupt, static screens and gratuitous scroll-reveal theatrics. Apply subtle, purposeful motion where state actually changes: hover, focus, open, submit, success, error, and content replacement.

## Decision Table

| Seen | Do |
|---|---|
| Extra paragraph repeats a chart trend | Delete it; keep labels and units |
| `h1` fills a minimal screen | One title step from the ladder |
| Nested card radius equals parent radius | Recompute inner as outer minus padding |
| Button accent shouts over the main action | Step down one neutral level or remove the accent role |
| Generic pack icon next to a custom mark | Pick one set for the whole surface |
| Empty state assumes perfect data | Add null, overflow, and error states from schema limits |
| Card fades up on every scroll | Show at rest; animate the state change instead |

## Stop

- A rule needs deleting content users act on: keep the information, remove only repetition.
- The fix requires changing backend contracts or validation: propose it, do not fake data.
- The design system forbids the change: keep the system and state the conflict.
- Contrast or hit targets fall below the accessibility floor: fix before shipping.

## Rules

- [anti-slop-taste](anti-slop-taste.md) sets direction and [frontend-design](frontend-design.md) sets the numeric system; this file is the ban list and enforcement pass.
- One typeface, three sizes, one spacing scale, one radius formula, one icon set, one purposeful motion path.
- Existing tokens and component APIs win; extend the token layer instead of forking a value per component.
- If a ban is intentionally kept, the design brief must name the reason.

## Checklist

- [ ] Ban list walked; every kept item has a stated reason.
- [ ] Deletion pass removed duplicate copy, eyebrows, extra headings, raw symbols, and vague token names.
- [ ] One typeface and a three-step size ladder; brand serif restricted to its named slot.
- [ ] Spacing values sit on the scale; related labels group tightly; nested radii satisfy outer = inner + padding.
- [ ] Accents are meaningful; neutrals step down or up to fix hierarchy and contrast.
- [ ] One icon set; icon size tracks text; icon-only targets are generous.
- [ ] States cover real data, validation limits, and schema constraints.
- [ ] Motion reacts to state changes only.
