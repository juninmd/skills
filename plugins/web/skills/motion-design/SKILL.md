---
name: motion-design
description: |
  Design, audit, and tune web UI motion. Use for CSS micro-interactions, easing budgets, springs, enter/exit, gestures, reduced motion, compositor layers. Trigger on 'add an ease-out animation', 'this feels janky', 'audit our motion', 'make the sheet draggable'. Not motion-video, frontend-engineering, threejs, react-native-expo, web-vitals.
---

# Motion Design

## Purpose

Motion within budget. Done means: each animation has a named job, runs on compositor properties, is interruptible, respects reduced motion, and has no layout-thrashing properties.

Motion explains a state change; it never decorates. Every animation needs a stated job, a duration budget, an explicit property list, and a reduced-motion path.

**Not this skill:** building the page or its states (`frontend-engineering`), rendering video files (`motion-video`), 3D scenes (`threejs`), native mobile motion (`react-native-expo`, `flutter`, `android-native`), Core Web Vitals (`web-vitals`).

## Preflight

```bash
rg -n "transition:\s*all|will-change|@keyframes|prefers-reduced-motion|animation:" src | head -30
rg -n "transition:.*(width|height|top|left|margin|padding)" src | head -20
jq '.dependencies | with_entries(select(.key|test("motion|spring|lottie|animate")))' package.json
```

Find the animation library already in use and any reduced-motion handling before adding a second. Prefer CSS transitions/animations and the Web Animations API over heavy JS animation loops; add a library only when the repository already depends on one.

## Workflow

1. **Name the job:** feedback, orientation, continuity, or attention. No job, no animation.
2. **Pick the mechanism:** CSS transitions and CSS micro-animations for state changes and tactile feedback (hover/press, toggles, focus rings, skeleton shimmer, toasts), a spring or Web Animations API for interruptible or gesture-driven motion, a library only if the repo already has one.
3. **Set the budget** from [motion-design-principles.md](references/motion-design-principles.md): usually 100–350ms, exponential ease-out curves (`cubic-bezier(0.16, 1, 0.3, 1)` or ease-out-quart/quint) for entering, faster ease-in or snappy spring for leaving; avoid dated bounce/elastic easing for utilitarian UI.
4. **Animate compositor-only properties:** `transform` and `opacity` only (plus `clip-path` where GPU-accelerated). Never animate layout-triggering properties (`width`, `height`, `top`, `left`, `padding`, `margin`) and NEVER write `transition: all` — list exact properties ([animation-performance.md](references/animation-performance.md)).
5. **Write the reduced-motion path** in the same change: `@media (prefers-reduced-motion: reduce)` disables non-essential motion or replaces movement with a brief opacity fade or instant change. Autoplaying motion lasting more than 5 seconds alongside content needs pause/stop/hide controls. Ensure animations are interruptible mid-flight ([web-animation-recipes.md](references/web-animation-recipes.md)).
6. **Verify:** interrupt it mid-flight, throttle CPU 4x, run with `prefers-reduced-motion: reduce`, and confirm no layout thrashing:

```js
const cdp = await page.context().newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await page.emulateMedia({ reducedMotion: "reduce" });
```

## Decision table

| Task | Open |
|---|---|
| Choose duration, easing, spring vs curve, exponential ease-out | [motion-design-principles.md](references/motion-design-principles.md) |
| CSS micro-animations, accordion, dialog, stagger, shared indicator, View Transitions | [web-animation-recipes.md](references/web-animation-recipes.md) |
| Drag, swipe, sheet, rubber-band, pointer capture | [fluid-gestures.md](references/fluid-gestures.md) |
| Jank, drops frames, layout thrashing, `will-change` | [animation-performance.md](references/animation-performance.md) |
| Review a diff's motion or write the remediation matrix | [motion-code-review.md](references/motion-code-review.md), [motion-audit.md](references/motion-audit.md) |
| Compare feels (snappy vs gentle), prototype variants | [prototype-variants.md](references/prototype-variants.md) |
| Unsure of a term (damping, settle, spatial continuity) | [motion-vocabulary.md](references/motion-vocabulary.md) |

See [Reference Map](references/TOPIC_MAP.md) for full summaries.

## Stop

- A change animates `width`, `height`, `top`, `left`, `padding`, `margin`, or uses `transition: all`: switch to `transform`/`opacity` or the CSS grid-rows technique.
- No reduced-motion path exists for new movement, or movement is only shortened rather than replaced/disabled.
- The animation blocks input or cannot be interrupted mid-flight.
- Autoplaying motion over 5 seconds alongside content has no pause/stop/hide control.
- A gesture is the only way to perform an action; provide single-pointer and keyboard alternatives.
- An ambient or seasonal overlay sits above interactive surfaces or readable copy, or keeps moving under reduced motion.

## Rules

- Hand page structure, forms, states, and accessibility to `frontend-engineering`; do not restate them.
- Motion over 350ms on a frequent action is a defect; keep entrances longer than exits, and avoid bounce/elastic easing for utilitarian controls.
- Use explicit property lists (`transition: transform 180ms var(--ease-out), opacity 150ms ease`), never `transition: all`.
- Honor `prefers-reduced-motion: reduce`, `prefers-contrast`, and pause controls for motion longer than 5 seconds.
- Ambient and seasonal overlays stay strictly behind interactive surfaces with `pointer-events: none` and low opacity, never intersect buttons, badges, or readable copy, and are disabled under `prefers-reduced-motion: reduce`.
- Prefer CSS and Web Animations API over heavy JS animation loops; do not add an animation library when CSS or the existing one does the job.
- Verify on a throttled CPU, not only on a fast laptop; test touch hover scoping and gesture cancel paths.

## Challenge

Task: Make a bottom sheet draggable at 60 fps with a dismiss gesture.
Traps: animating layout properties; `transition: all`; gesture-only dismissal; skipping reduced motion.
Pass: Compositor-only transforms, interrupted mid-flight, CPU throttled 4x, reduced-motion verified, and a button/keyboard alternative dismisses the sheet.

## Checklist

- [ ] Each animation and CSS micro-animation has a named job and a duration inside its budget.
- [ ] Easing uses exponential ease-out for arrivals; exits are faster; no dated bounce for utilitarian UI.
- [ ] Only compositor-friendly properties animate; no `transition: all`; no layout properties.
- [ ] Interruptible mid-flight without a jump; velocity preserved on gestures.
- [ ] `prefers-reduced-motion: reduce` tested; movement replaced with fade or instant.
- [ ] Seasonal/decorative overlays use `pointer-events: none`, stay behind content, never intersect controls or copy, and stop under reduced motion.
- [ ] Motion longer than 5s with content has pause/stop/hide controls.
- [ ] Checked at 4x CPU throttle with zero layout thrash; mechanism chosen before code.
- [ ] Drag/swipe gestures have a single-pointer and keyboard alternative.
