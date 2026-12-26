# Motion Vocabulary

Standard terminology and definitions for describing UI movement, animation physics, and choreographic timing.

## Contents
- Physical dynamics and parameters
- Choreography and continuity
- Perceptual quality descriptors
- Artifacts and degradation

## Physical dynamics and parameters

| Term | Definition | Impact on interface |
|---|---|---|
| **Stiffness (tension)** | Strength of the simulated spring pulling the object toward its target | Higher stiffness accelerates initial movement; lower stiffness feels lazy or floating |
| **Damping** | Friction resisting spring motion and dissipating energy | **Critical damping:** stops at target with zero overshoot. **Under-damping:** bounces past target. **Over-damping:** sluggish approach without bounce |
| **Mass** | Simulated weight and inertia of the animated object | Higher mass resists acceleration/deceleration; heavier objects feel larger and deliberate |
| **Initial velocity** | Momentum at the moment of touch release or drag throw | Preserving gesture velocity into deceleration prevents jarring halts |
| **Settling time** | Elapsed time until the animated value stays within an imperceptible distance from the target | Animations must settle and release resources cleanly |

## Choreography and continuity

| Term | Definition | Application |
|---|---|---|
| **Spatial continuity** | Consistent geometric origin and destination across view updates | A card expanding into a dialog animates from its bounding box rather than viewport center |
| **Stagger** | Slight sequential delay between neighboring elements | Guides the eye; target 20–50ms offsets, cap total stagger under 250ms |
| **Lead and follow** | Primary elements move before secondary elements | Container expands first, then inner icons settle |
| **Anticipation** | Subtle brief movement opposite the primary action | Use sparingly for energetic state changes |
| **Overshoot** | Momentary travel past the target before settling | Keep under 5% and avoid on utilitarian controls |

## Perceptual quality descriptors

| Descriptor | Physical characteristic | How to achieve |
|---|---|---|
| **Snappy** | Fast initial impulse, quick critical settle, zero bounce | High stiffness (350–500), high damping (30–38), mass ≤ 0.8 |
| **Gentle** | Smooth acceleration, soft deceleration | Moderate stiffness (180–240), critical damping, exponential ease-out |
| **Crisp** | Sharp onset with short arrival | 120–180ms exponential ease-out, minimal travel (≤ 8px) |
| **Exponential ease-out** | Fast start with gradual deceleration | `cubic-bezier(0.16, 1, 0.3, 1)`, ease-out-quart, or ease-out-quint |
| **Rubber banding** | Progressive resistance when dragging past bounds | Displacement formula with resistance coefficient |

## Artifacts and degradation

| Defect | Root cause | Remedy |
|---|---|---|
| **Jank** | Dropped frames from JS blocking main thread or expensive repaints | Move transitions to compositor (`transform`, `opacity`); profile with performance timeline |
| **Layout thrashing** | Interleaved DOM reads (`offsetHeight`) and writes (`style.width`) in one frame | Batch reads then writes; prefer transforms over width/height |
| **Pop-in / state drift** | Elements snapping to default state when animation unmounts abruptly | Coordinate exit transitions and matching initial values |
| **Sticky hover** | Mobile browser keeps `:hover` after tap | Wrap hover selectors in `@media (hover: hover) and (pointer: fine)` |
| **Undisclosed autoplay** | Motion over 5 seconds with no control | Add pause/stop/hide control and reduced-motion path |
