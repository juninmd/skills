# Fluid Gestures and Direct Manipulation

Implementation patterns for physics-aware, velocity-aware touch and drag interactions in web interfaces.

## Contents
- Principles of direct manipulation
- Velocity tracking and momentum preservation
- Rubber-band resistance physics
- Gesture-driven sheet dismissal
- Pointer event discipline
- Keyboard and single-pointer alternatives
- Reduced motion

## Principles of direct manipulation

1. **1:1 finger tracking:** an element follows the pointer or finger with zero lag or artificial smoothing while contact is active.
2. **Velocity continuity:** when contact ends, the element inherits release velocity; snapping immediately to a static duration curve breaks the physical illusion.
3. **Interruptibility:** while an element is in flight, a new touch catches it instantly at its current position and momentum.
4. **Alternative path:** every drag, swipe, pinch, or path gesture has a single-pointer click/tap and keyboard alternative unless dragging is essential (WCAG 2.5.7).

Use Pointer Events for unified mouse, touch, and pen handling. `touch-action: none` or `pan-y` is allowed only on active drag surfaces so native scrolling is not stolen.

## Velocity tracking and momentum preservation

Calculate release velocity over the trailing ~100ms window rather than the lifetime of the drag:

```ts
type Velocity = { x: number; y: number };

export function trackVelocity(now: number, x: number, y: number, last: { t: number; x: number; y: number }) {
  const dt = Math.max(now - last.t, 1);
  return { vx: (x - last.x) / dt, vy: (y - last.y) / dt, t: now, x, y };
}
```

Pass the release velocity into a spring solver or Web Animations API keyframe start offset so the element continues naturally instead of snapping to a fixed curve.

## Rubber-band resistance physics

When an element is dragged past its bounds, apply progressive resistance rather than a hard stop:

$$d = \Delta x \cdot \left(1 - \frac{1}{\frac{\Delta x \cdot c}{D} + 1}\right)$$

Where $\Delta x$ is raw drag distance past the boundary, $D$ is the container dimension, and $c$ is the resistance coefficient (commonly `0.55`).

```ts
export function rubberBand(offset: number, maxDimension: number, coefficient = 0.55): number {
  if (offset <= 0) return offset;
  return (offset * coefficient * maxDimension) / (maxDimension + coefficient * offset);
}
```

## Gesture-driven sheet dismissal

Dismissible sheets evaluate both displacement and flick velocity, and always expose a visible button alternative:

```ts
function onPointerUp({ offsetY, velocityY }: { offsetY: number; velocityY: number }) {
  if (offsetY > 120 || velocityY > 500) onClose();
}
```

- Keep a close button with an accessible name in the sheet header.
- During drag, disable text selection on the handle and non-target regions; leave interactive controls inside the sheet operable.
- On dismiss, return focus to the trigger and restore page scroll.

## Pointer event discipline

- Call `element.setPointerCapture(event.pointerId)` on pointer down so tracking continues outside element bounds, and release on up/cancel.
- Bind `pointercancel` to return the element safely to rest when the OS takes focus or a gesture is interrupted.
- Apply `overscroll-behavior: contain` inside scrollable sheets so scroll does not chain to the page.
- Ignore mouse secondary buttons; track only the primary pointer.

```ts
el.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  el.setPointerCapture(e.pointerId);
});
el.addEventListener("pointercancel", () => settleToRest());
```

## Keyboard and single-pointer alternatives

- Reorder lists: provide move up/down buttons or pick-then-place controls with keyboard support.
- Sliders and carousels: support arrow keys, Home/End, and explicit previous/next buttons.
- Sheets and dismiss actions: provide a close button; Enter/Space activates it.
- Pinch zoom: never disable browser zoom; provide zoom buttons for canvas-like viewers.

## Reduced motion

- During drag, movement must follow the finger (direct manipulation remains meaningful).
- On release, if `prefers-reduced-motion: reduce` is active, settle instantly or with a short opacity fade instead of a long spring.
- Disable decorative overshoot and parallax effects under reduced motion.

## Decision table

| Gesture | Required alternative | Physics |
|---|---|---|
| Drag to dismiss sheet | Close button + Esc + keyboard focus return | Distance threshold or velocity > ~500px/s |
| Drag to reorder list | Move up/down buttons or pick-then-place | Item follows pointer 1:1, siblings shift with transform |
| Swipe carousel | Previous/next buttons + keyboard arrows | Snap to nearest item, respect reduced motion |
| Pinch to zoom canvas | Zoom in/out buttons + keyboard shortcuts | Anchor zoom at cursor/finger |
| Pull to refresh | Refresh button | Rubber-band overscroll, cancel on release |

## Stop

- A gesture is the only path to an action.
- `touch-action: none` is applied broadly to normal page content.
- Pointer capture is missing or `pointercancel` leaves the element stuck.
- Release velocity is discarded, producing a visible snap.
- Reduced-motion users still get long springs or decorative overshoot.

## Rules

- 1:1 tracking while active; preserve velocity on release; stay interruptible.
- Keep drag surfaces scoped; never block native page scrolling globally.
- Provide visible button and keyboard equivalents; return focus on close.
- Honor reduced motion on release animations.
- Hand accessibility semantics to `frontend-engineering`; hand page structure to `frontend-engineering`.
