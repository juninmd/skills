# Visual Craft, Color, Typography, and Copy

## Contents
- Design context first
- Deliberate color strategies
- Perceptual color and tinted neutrals
- Anti-slop bans
- Typography and measure
- Interface copywriting
- Decorative overlays and label casing
- Resilient content
- Hero and opening screen
- Decision table
- Stop and rules
- Checklist

## Design context first

Before writing UI code, establish the audience, the physical usage context (device, ambient light, density needs), and the visual direction. Never default blindly to dark mode or a generic SaaS template; justify light versus dark from the usage scenario.

Write a short design read before markup:

1. **Page kind:** landing, portfolio, dashboard, editorial, checkout, or utility workspace.
2. **Audience:** who uses it, how often, and under what pressure.
3. **Subject:** the product's domain and materials; distinctive choices come from the subject, not a style label.
4. **Constraints:** existing brand tokens, accessibility level, public-sector or trust-critical context, RTL and long translations.
5. **One bold move:** one memorable element; keep everything around it quiet.

Set three dials from the read: `DESIGN_VARIANCE` (symmetry to asymmetry), `MOTION_INTENSITY` (static to choreographed), and `VISUAL_DENSITY` (airy to cockpit). Pick values for this audience, not for generic taste.

## Deliberate color strategies

Choose one strategy intentionally and write it down in the design read.

| Strategy | Use when | Surface share |
|---|---|---|
| **Restrained** | Productivity tools, dashboards, settings, dense workspaces | Tinted neutrals plus one accent, accent at 10% or less of surface area |
| **Committed** | Identity-driven product pages and brand moments | One dominant brand color carrying 30–60% of surface area |
| **Full palette** | Editorial, data-rich apps, multi-category views | Three or four named semantic roles with clear meaning |
| **Drenched** | Hero or campaign moments | Saturated canvas as the primary surface; keep reading zones legible |

Use color for state and meaning, not decoration. An accent used everywhere is no longer an accent. Status colors need text, shape, or an icon alongside them.

## Perceptual color and tinted neutrals

- Prefer `oklch(L C H)` for perceptually uniform lightness and chroma scales, and `color-mix(in oklch, ...)` for tints and interaction states.
- Avoid pure `#000000` and `#ffffff` for large surfaces. Tint neutrals slightly toward the primary hue (chroma about `0.005–0.01`) so grays harmonize with the palette.
- Set `color-scheme: light dark` on `:root`, sync `<meta name="theme-color">` with the active surface, and re-check contrast in every theme.
- Keep semantic tokens in a middle layer: primitives are never read by components. See `design-systems.md`.

```css
:root {
  color-scheme: light dark;
  --surface: oklch(98% 0.006 250);
  --surface-raised: oklch(100% 0 0 / 0);
  --ink: oklch(22% 0.012 250);
  --muted: oklch(48% 0.010 250);
  --line: oklch(88% 0.008 250);
  --accent: oklch(56% 0.16 250);
  --accent-ink: oklch(99% 0.005 250);
}
@media (prefers-color-scheme: dark) {
  :root {
    --surface: oklch(18% 0.010 250);
    --surface-raised: oklch(23% 0.012 250);
    --ink: oklch(94% 0.006 250);
    --muted: oklch(72% 0.010 250);
    --line: oklch(34% 0.010 250);
    --accent: oklch(72% 0.14 250);
    --accent-ink: oklch(18% 0.010 250);
  }
}
```

Check contrast after mixing: 4.5:1 for normal text, 3:1 for large text, UI boundaries, and focus rings.

## Anti-slop bans

Flag and rewrite these unless the brief explicitly justifies them. A ban kept on purpose needs a reason in the design read.

| Ban | Rewrite |
|---|---|
| Colored side-stripe borders (`border-left` or `border-right` at 2px or more) as decorative accents on cards, alerts, or list items | Use spacing, a tinted surface, a leading icon with a label, or plain copy |
| Gradient-filled text (`background-clip: text` with a gradient), including loud decorative gradients on section or results headings | Solid ink token with hierarchy from scale, weight, and color |
| Default purple or violet-on-black neon glows and gratuitous dark-mode halos | Neutral surfaces with a deliberate hue and readable mid-tones |
| Decorative glassmorphism (`backdrop-filter: blur` plus translucent borders) as a default card style | Flat or subtly raised surface; reserve blur only for purposeful overlays such as a modal scrim |
| Lazy card wrapping or nested cards (cards inside cards) | Whitespace, subtle dividers, typographic hierarchy, or edge-to-edge bands |
| Identical repetitive icon-tile feature grids or cliché hero-metric templates (oversized stat plus tiny label plus gradient accent) | Subject-specific composition, tables, or a quiet inline stat strip |
| Emojis used as UI icons | Crisp, consistent vector icons (SVG), with `aria-hidden="true"` when decorative |
| Modal-as-first-thought for every interaction | Inline editing, progressive disclosure, slide-over panels, or a dedicated route before a modal |
| Gray text on colored backgrounds | Tinted dark or light inks with verified contrast |
| Eyebrow labels over every heading, pulsing icons, glowing text, redundant section separators, mixed serif/sans in product UI, or content that starts hidden behind scroll reveal | Delete the chrome; one clear heading; visible at rest; one typeface with a restricted brand serif slot |
| Ambient or seasonal decorative overlay above content, buttons, badges, or readable copy | Keep it strictly behind interactive surfaces with `pointer-events: none` and low opacity; never intersect controls or readable text; disable under `prefers-reduced-motion` (`motion-design`) |

Audit for slop:

```bash
rg -n -g '!node_modules' -i 'eyebrow|pulse|glow|scroll-reveal|backdrop-blur|bg-gradient|from-purple|to-purple|bg-clip-text|border-[lr]-[2-9]|animate-(in|fade|slide)' src app components
rg -n -g '!node_modules' ' · |→|—' src --glob '*.{tsx,jsx,html,vue,svelte}' | head -30
```

## Typography and measure

- Maintain a ratio of at least `1.25` between adjacent type scale steps. Combine scale, weight, and tracking: tighter display tracking around `-0.02em`, body line-height `1.4–1.6`, display `1.05–1.2`.
- Cap prose line length at `65–75ch` (`max-width: 65ch` or `34–44rem` for a reading column). Do not let paragraphs run edge to edge on wide screens.
- Use `font-variant-numeric: tabular-nums` for tables, counters, prices, timers, and numeric comparisons.
- Use `text-wrap: balance` on headings and `text-wrap: pretty` on body paragraphs to prevent awkward widows and orphans.
- Use real typographic characters: ellipsis `…` rather than `...`, curly quotes where appropriate, and non-breaking spaces between numbers and units (`10&nbsp;MB`) or shortcuts (`⌘&nbsp;K`).
- Use one typeface for product UI and keep the ladder tight; restrict a brand serif to an explicit marketing slot.
- Use monospace for genuine data (IDs, timestamps, code, measurements), not as a default label style.
- Keep labels and table headers in sentence case. Display headings may tighten tracking; body text stays comfortable.

```css
:root {
  --text-base: 1rem;
  --text-lg: 1.25rem;    /* 1.25 ratio */
  --text-xl: 1.563rem;
  --text-2xl: 1.953rem;
  --measure: 68ch;
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
}
h1, h2, h3 { text-wrap: balance; letter-spacing: -0.02em; }
p { max-width: var(--measure); line-height: 1.55; text-wrap: pretty; }
table, .numeric { font-variant-numeric: tabular-nums; }
```

## Interface copywriting

- Write from the user's perspective in the active voice and plain verbs; avoid internal system jargon.
- Use specific action labels: "Save API key", "Publish post", "Add member" — not vague "Submit" or "Continue".
- Match action vocabulary across the flow: button "Publish" leads to toast "Published".
- Loading states end with `…` ("Saving…") and preserve the button label and dimensions.
- Error messages explain plainly what happened and how to fix it ("Couldn't save: you're offline. Your edits are kept; retry when connected.").
- Empty states guide the user toward the next useful action ("No invoices yet. Create your first invoice.").
- Errors preserve the user's input and offer the fixing action. Do not disable a control without an explanation and a path forward.

## Decorative overlays and label casing

- Ambient and seasonal overlays stay strictly behind interactive surfaces: `pointer-events: none`, low opacity, never intersecting buttons, badges, or readable copy, and disabled under `prefers-reduced-motion` (`motion-design`).
- Audit rendered data labels (weekdays, genres, statuses) for consistent capitalization across peers; one casing rule per set, never Title Case mixed with sentence case in the same collection.
- Section and results headings use solid ink; no loud decorative text gradient.

## Resilient content

- Always handle empty, loading, error, partial, and extreme-length content: very short and very long strings, null fields, missing translations, and stale data.
- Flex and grid children containing truncatable text MUST set `min-w-0` so `truncate`, `line-clamp-*`, and `break-words` actually work.
- Never hide overflow to mask broken layout; fix the parent or wrap the text.
- Put full text in a `title`, tooltip, or detail view when truncating. Keep the accessible name complete.
- Read backend schemas and validation limits so states reflect real data, not idealized samples.

```tsx
<div className="flex min-w-0 items-center gap-3">
  <img src={avatar} width={32} height={32} alt="" className="shrink-0 rounded-full" />
  <span className="min-w-0 truncate text-sm">{displayName}</span>
</div>
```

## Hero and opening screen

- Content, workspace, dashboard, search, and utility pages open with live content; never push real content below a full-viewport marketing banner.
- A brand or campaign hero is not the default split layout (heading, paragraph, button, link, rule, and stat columns beside a media box). Choose a composition from the subject: monumental type over a wide stage, full-bleed takeover, layered depth, or a poster color block.
- At most 25 words of supporting copy and one primary action. No bottom KPI strip. The headline is visible at rest, never stuck at `opacity: 0`.
- One primary call to action per section; group filters with a segmented control, tabs, radios, `<select>`, or direct manipulation, not a cluster of bordered buttons.
- Group with whitespace, 1 px dividers, or surface tint; no card inside a card. Reserve pills and bordered shapes for interactive controls and real status cells.
- Carry the same craft below the fold; do not collapse into three identical card rows after screen one.
- Name transition properties explicitly and keep motion within `../../motion-design/SKILL.md` budgets.

## Decision table

| Seen | Do |
|---|---|
| Brief has no visual direction | Write the design read and choose one color strategy before markup |
| Palette uses pure black or white on large surfaces | Move to OKLCH tokens and tint neutrals toward the primary hue |
| Card has a colored left or right stripe | Remove it; group with spacing, tint, or a labeled icon |
| Heading uses gradient text or neon glow | Solid ink token with hierarchy from type and weight |
| Glass blur on every card | Flat or raised token surface; keep blur only for purposeful overlays |
| Cards nested inside cards | One surface or a hairline divider; remove the outer box |
| Row of identical icon-tile features | Recompose around the subject; use a table, list, or quieter layout |
| Emoji stands in for a control icon | Accessible SVG icon from one set |
| Modal opens for a simple edit | Use inline edit, disclosure, slide-over, or a route |
| Long string breaks the layout | Set `min-w-0` on the flex or grid child; truncate with full text available |
| Body lines run past 75ch on a wide screen | Cap the reading column and re-check headings |
| Numbers shift width while updating | Apply `tabular-nums` |
| CTA says "Submit" or error says "Something went wrong" | Use the concrete verb and state cause plus fix |
| Section or results heading uses a loud decorative text gradient | Solid ink token with hierarchy from scale and weight |
| Ambient/seasonal overlay crosses buttons or readable copy | Put it behind content with `pointer-events: none` and low opacity; disable under reduced motion |
| Weekday, genre, or status labels mix capitalization | Normalize to one casing rule across the peer set |

## Stop

- The design has no stated audience, usage context, and color strategy. Stop; the result will default to a template.
- A ban from the table appears without a written reason in the brief or design read.
- Contrast fails, text is unreadable on a colored surface, or a long string breaks the box.
- A decorative or seasonal overlay intersects controls or readable copy, or label capitalization is inconsistent within a set.
- The repository's design system forbids the change. Keep the system and report the conflict.

## Rules

- Existing brand tokens and component contracts outrank aesthetic defaults.
- One accent for action and focus; status hues only for real status.
- Whitespace and type hierarchy carry structure before borders and shadows.
- Use `color-mix()` or token steps for states instead of new hard-coded colors.
- When a ban is intentionally kept, the design read names the reason.
- Pair every visual choice with a contrast check and a narrow-viewport check.

## Checklist

- [ ] Audience, usage context, theme rationale, and color strategy stated before markup.
- [ ] OKLCH tokens and tinted neutrals defined; no pure black/white large surfaces; contrast checked.
- [ ] Every anti-slop ban walked; any kept item has a written reason.
- [ ] Type scale ratio ≥ 1.25, measure 65–75ch, `tabular-nums`, and `text-wrap` applied.
- [ ] Copy uses specific action labels, consistent verbs, helpful errors, and guided empty states.
- [ ] Data labels share one casing rule; section/results headings use solid ink; decorative overlays stay behind content and respect reduced motion.
- [ ] Resilient content tested with short, long, null, loading, empty, and error values; `min-w-0` set.
- [ ] Opening screen fits its format; one primary action; no nested cards or KPI strip.
