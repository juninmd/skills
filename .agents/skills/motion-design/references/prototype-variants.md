# Motion Prototyping and Variant Exploration

Techniques for building runtime variant pickers, comparing motion personalities, and tuning physics parameters.

## Contents
- Why prototype motion variants
- Motion personality profiles
- Runtime variant switcher
- Blind evaluation workflow
- Promoting selected variants to tokens
- Decision table

## Why prototype motion variants

Motion cannot be judged accurately from static specs or raw numbers. Micro-differences in easing, stiffness, and damping change the perceived personality of a feature:

- Build 3–4 distinct variants behind an ephemeral runtime toggle so stakeholders test tactile feel in the browser.
- Compare side by side to replace subjective debate with observed interaction.
- Keep variants out of production paths; remove the picker before shipping.

## Motion personality profiles

| Profile | Stiffness | Damping | Mass | Perceived character |
|---|---|---|---|---|
| **Snappy (default)** | 420 | 34 | 0.8 | Responsive, efficient, zero bounce; productivity tools and frequent actions |
| **Gentle / Cinematic** | 220 | 26 | 1.0 | Soft deceleration, smooth arrival; editorial and reading views |
| **Tactile / Spring** | 360 | 22 | 0.9 | Subtle overshoot (3–5%); playful toggles and micro-interactions |
| **Sharp / Exponential** | — | — | — | CSS `cubic-bezier(0.16, 1, 0.3, 1)` at 160ms; deterministic, no bounce |

## Runtime variant switcher

Embed an unobtrusive developer control during prototype review; drive values with CSS custom properties or a small config object:

```tsx
const PRESETS = {
  Snappy: "cubic-bezier(0.16, 1, 0.3, 1) 140ms",
  Gentle: "cubic-bezier(0.22, 1, 0.36, 1) 260ms",
  Sharp: "cubic-bezier(0.16, 1, 0.3, 1) 160ms",
} as const;

export function MotionExplorer({ children }: { children: React.ReactNode }) {
  const [preset, setPreset] = React.useState<keyof typeof PRESETS>("Snappy");
  return (
    <div data-motion={preset} style={{ "--motion": PRESETS[preset] } as React.CSSProperties}>
      <div role="group" aria-label="Motion variants" className="fixed bottom-4 right-4 flex gap-1 rounded-full border p-1">
        {Object.keys(PRESETS).map((key) => (
          <button key={key} type="button" aria-pressed={preset === key} onClick={() => setPreset(key as keyof typeof PRESETS)}>
            {key}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
```

Use `var(--motion)` for the animated transition during the prototype; never ship the switcher.

## Blind evaluation workflow

1. Label prototypes with generic names (`Option A`, `Option B`, `Option C`).
2. Ask team members to complete standard tasks (archive five items, open three dialogs).
3. Record feedback on perceived speed, distractibility, fluidity, and reduced-motion behavior.
4. Reveal underlying values only after preferences are established.

## Promoting selected variants to tokens

Commit chosen values to the design token dictionary rather than scattering constants across components:

```ts
export const motionTokens = {
  durations: { instant: "100ms", fast: "140ms", normal: "220ms", slow: "320ms" },
  easings: {
    out: "cubic-bezier(0.16, 1, 0.3, 1)",
    exit: "cubic-bezier(0.7, 0, 0.84, 0)",
  },
  springs: {
    interactive: { stiffness: 420, damping: 34, mass: 0.8 },
    sheet: { stiffness: 320, damping: 28, mass: 1.0 },
  },
} as const;
```

## Decision table

| Need | Profile |
|---|---|
| Frequent button/tab feedback | Snappy or Sharp, 100–160ms |
| Modal or sheet reveal | Snappy spring or 220ms exponential ease-out |
| Editorial reading view | Gentle, 220–260ms |
| Playful toggle accent | Tactile with <5% overshoot |
| Reduced-motion user | Instant or brief opacity fade; no movement |
