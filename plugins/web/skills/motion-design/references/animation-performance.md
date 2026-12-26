# Animation Performance and Frame Budgeting

Technical guidelines for profiling, optimizing, and maintaining 60fps and 120fps UI animations.

## Contents
- Frame budgets and the browser pipeline
- Compositor vs paint vs layout properties
- GPU acceleration and `will-change` discipline
- Eliminating layout thrashing
- DevTools profiling and inspection
- Decision table
- Stop and rules

## Frame budgets and the browser pipeline

| Target refresh rate | Budget per frame | Typical main-thread allotment |
|---|---|---|
| 60 Hz (standard displays) | 16.6ms | ~10ms (leaves margin for OS and GC) |
| 120 Hz (mobile and high-refresh) | 8.33ms | ~5ms |

If JavaScript execution, style calculation, or layout exceeds the budget, the browser drops frames and motion looks janky.

## Compositor vs paint vs layout properties

`[ JavaScript / DOM ] → [ Layout (Reflow) ] → [ Paint ] → [ Composite ]`

| Pipeline stage | Triggers | Cost | Recommendation |
|---|---|---|---|
| **Layout (reflow)** | `width`, `height`, `top`, `left`, `margin`, `padding`, `font-size`, `display` | Highest | **Never animate.** Recalculates geometry across the DOM. |
| **Paint** | `color`, `background-color`, `box-shadow`, `border-color`, `outline` | Medium | Avoid rapid animation; renders pixels into layers. |
| **Composite** | `transform` (`translate3d`, `scale`, `rotate`), `opacity`, GPU-accelerated `clip-path` | Lowest | **Strict standard.** Runs on GPU compositor threads with no layout work. |

Also avoid `transition: all`: it can animate paint and layout properties you did not intend.

## GPU acceleration and `will-change` discipline

`will-change` hints the browser to promote an element to its own compositor layer in advance.

1. **Never apply globally:** `* { will-change: transform; }` allocates GPU textures for thousands of nodes and can exhaust mobile VRAM.
2. **Scope to active motion:** add `will-change` for the duration of an animation and remove it when settled.
3. **Use transforms to promote:** `translate3d(x, y, 0)` promotes where needed without legacy hacks; prefer `transform` and `opacity` over layout properties.

```css
/* Only while actively animating a drawer */
.drawer.is-animating { will-change: transform, opacity; }
```

## Eliminating layout thrashing

Layout thrashing happens when JavaScript interleaves DOM dimension reads with style writes, forcing synchronous reflows.

```ts
// Defective: forces synchronous reflow per element
elements.forEach((el) => {
  const height = el.offsetHeight;          // read (forces layout)
  el.style.height = `${height * 1.2}px`;   // write (invalidates layout)
});

// Correct: batch all reads, then all writes
const heights = elements.map((el) => el.offsetHeight);
elements.forEach((el, index) => {
  el.style.height = `${heights[index] * 1.2}px`;
});
```

Better still, avoid reading geometric dimensions in animation loops; measure once before launching motion. During React render, never call `getBoundingClientRect()` or `offsetHeight`.

## DevTools profiling and inspection

1. **Rendering tab:** enable Paint Flashing (green repaints) and Layout Shift Regions (blue shifts). During pure spatial motion, no green flashes should appear.
2. **Performance panel:** record an interaction for 3–5 seconds while triggering the animation. Verify the Frames timeline has no red "Long Frame" markers and that CPU time is dominated by compositing, not layout/rendering.
3. **Throttle CPU 4x** and confirm the animation stays usable; test with `prefers-reduced-motion: reduce`.

## Decision table

| Symptom | Cause | Fix |
|---|---|---|
| Frame drops on mobile | Animating layout or paint properties | Move to `transform`/`opacity`/`clip-path` |
| Memory spike or tab crash | Global `will-change` on many nodes | Scope `will-change` to active elements only |
| Animation pauses during scroll | Long main-thread tasks or layout reads | Break tasks, batch reads/writes, avoid render-time measurements |
| Blurry text during transform | Fractional scale or 3D layer rasterization | Animate integer/consistent transforms; check `will-change` placement |
| Jank only in dev | Unminified dev build / StrictMode overhead | Verify on production build and throttled CPU |

## Stop

- Animation touches `width`, `height`, `top`, `left`, `padding`, `margin`, or uses `transition: all`.
- `will-change` appears globally or on every list item.
- DOM reads and writes are interleaved in an animation loop.
- The result was only tested on an unthrottled desktop.

## Rules

- Composite only: `transform`, `opacity`, GPU-accelerated `clip-path`.
- Batch DOM reads before writes; never measure during render or animation ticks.
- Scope `will-change` and remove it when motion settles.
- Verify on a 4x-throttled CPU and with reduced motion enabled.
- Hand field performance budgets to `web-vitals`.
