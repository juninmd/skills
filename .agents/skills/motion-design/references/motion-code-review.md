# Motion Code Review Standards

Adversarial review criteria and verification checklist for UI motion, animation, and interaction code.

## Contents
- Mandatory gates
- Critical anti-patterns
- Easing and physics evaluation
- Reduced motion and accessibility
- Output format for review findings
- Decision table

## Mandatory gates

| Gate | Check | Action if failed |
|---|---|---|
| **Property gate** | Does the transition touch anything other than `transform`, `opacity`, or `clip-path`? | **Reject.** Animate transforms or CSS Grid rows instead of layout dimensions. |
| **Blanket rule** | Does code contain `transition: all`? | **Reject.** Require explicit property enumeration (for example `transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 150ms ease`). |
| **Duration gate** | Does an interactive transition exceed 350ms without gesture physics? | **Flag.** Shorten to 150–250ms to maintain responsiveness. |
| **Easing gate** | Does an entrance use ease-in, linear spatial motion, or dated bounce/elastic? | **Flag.** Use exponential ease-out for arrivals; faster exit. |
| **Reduced-motion gate** | Is there a `prefers-reduced-motion: reduce` fallback that disables or replaces movement? | **Reject.** Provide reduced-motion override or instant/fade path. |
| **Autoplay gate** | Does autoplaying motion lasting more than 5 seconds sit alongside content with no pause/stop/hide control? | **Reject.** Add controls. |
| **Hover gate** | Are hover transitions applied to touch devices? | **Flag.** Scope hover states inside `@media (hover: hover) and (pointer: fine)`. |
| **Interruptibility gate** | Can the user click away or trigger reverse state mid-flight without snapping? | **Flag.** Preserve current progress/velocity or reverse from current state. |
| **Gesture gate** | Is a drag or swipe the only way to act? | **Reject.** Add single-pointer and keyboard alternative. |
| **Decorative overlay gate** | Does an ambient or seasonal overlay sit above interactive surfaces or readable copy, or move under reduced motion? | **Reject.** Keep it behind content with `pointer-events: none` and low opacity, never intersect buttons, badges, or copy, and disable under `prefers-reduced-motion: reduce`. |

## Critical anti-patterns

### 1. Animating geometric layout properties

```css
/* Reject: causes layout reflow every frame */
.drawer { transition: width 300ms ease, left 300ms ease; }

/* Accept: compositor-only translation with explicit properties */
.drawer {
  transition: transform 240ms cubic-bezier(0.16, 1, 0.3, 1), opacity 150ms ease;
  transform: translate3d(0, 0, 0);
}
```

Do not apply `will-change` globally; set it only while an element is actively animating and remove it when settled.

### 2. The `transition: all` trap

`transition: all` animates unintended properties such as color, background, border, and display, causing delays during theme switches or DOM changes.

```css
/* Reject */
.button { transition: all 0.2s ease; }

/* Accept */
.button {
  transition: transform 120ms cubic-bezier(0.16, 1, 0.3, 1), background-color 150ms ease;
}
```

### 3. Sluggish exits and bouncing entrances

Elements leaving should exit faster than they entered. Entry: about 240ms exponential ease-out or responsive spring. Exit: 140–180ms ease-in or snappy spring. Avoid bounce/elastic on utilitarian controls.

## Easing and physics evaluation

- **Ease-in on entrance:** never; it delays the content the user is waiting for.
- **Linear spatial motion:** never for UI movement; reserve linear for spinners and opacity fades.
- **Exponential ease-out:** preferred for arrivals: `cubic-bezier(0.16, 1, 0.3, 1)`.
- **Springs:** use for direct manipulation and interrupted transitions; preserve release velocity.
- **Long loops:** stop decorative loops; if longer than 5 seconds with content, add pause/stop/hide.

## Reduced motion and accessibility

- Disable parallax scrolling, full-screen zooms, and rotational spins when reduced motion is requested.
- Simple opacity fades are acceptable when a state change needs emphasis without movement.
- Seasonal and ambient overlays obey the same reduced-motion switch, use `pointer-events: none`, stay strictly behind interactive surfaces with low opacity, and never intersect buttons, badges, or readable copy; verify hit-testing with the overlay rendered.
- Gesture-only actions need keyboard/single-pointer alternatives.
- Hover effects must not stick on touch devices.

```css
@media (prefers-reduced-motion: reduce) {
  .animated-card { transition: opacity 120ms linear; transform: none; }
}
```

## Output format for review findings

Report findings in a structured table with file locations:

| Location | Before | Proposed fix | Rationale / impact |
|---|---|---|---|
| `src/components/Sheet.tsx:42` | `transition: height 0.4s` | CSS Grid row reveal or `transform: translateY()` | Eliminates layout thrash during expansion |
| `src/styles/button.css:12` | `transition: all 0.25s ease-in` | `transition: transform 100ms ease-out` | Removes sluggish click latency and sticky touch hover |
| `src/components/Modal.tsx:18` | No reduced-motion check | Add `prefers-reduced-motion` branch | Prevents vestibular discomfort |
| `src/components/Carousel.tsx:30` | Swipe-only navigation | Add previous/next buttons and keyboard arrows | Meets WCAG 2.5.7 |

## Decision table

| Finding | Severity | Fix |
|---|---|---|
| Animated `width`/`height`/`top`/`left`/`padding`/`margin` | Blocker | Move to transform/opacity or grid-rows |
| `transition: all` | Blocker | List exact properties |
| Missing reduced-motion path | Blocker | Add reduced-motion media query or hook |
| Autoplay > 5s with no pause control | Blocker | Add pause/stop/hide control |
| Gesture-only interaction | Blocker | Add button and keyboard alternative |
| Seasonal/decorative overlay above controls or copy, or animated under reduced motion | Blocker | Move behind surfaces with `pointer-events: none` and low opacity; disable with reduced motion |
| Bounce/elastic on primary controls | Major | Switch to exponential ease-out |
| Exit slower than enter | Minor | Shorten exit; keep entry longer |
| `will-change` on many nodes | Minor | Scope to active animation only |
| Hover effects on touch | Minor | Wrap in hover/pointer media query |
