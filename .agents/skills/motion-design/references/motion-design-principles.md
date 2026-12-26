# Motion Design Principles

Foundational guidelines for purposeful UI animation, timing, physics, and polish in web applications.

## Contents
- Core philosophy
- The motion decision framework
- Duration and timing budgets
- Exponential easing and spring physics
- Transform and clip-path discipline
- State interruptibility
- Reduced motion and autoplaying controls
- Decision table
- Code review format

## Core philosophy

Motion in software is functional communication, not decoration. When an interface moves well:

- **Spatial continuity is preserved:** users understand where elements originated and where they traveled.
- **Physical plausibility builds trust:** objects feel like they have mass, friction, and responsive reactivity.
- **Unseen details compound:** polish is the cumulative effect of invisible correctness — settling curves that match interaction speed, no layout shifts, and predictable state changes.

If an animation exists only to call attention to itself, omit it.

## The motion decision framework

| Criterion | Question | Guidance |
|---|---|---|
| **Purpose** | Does this motion explain spatial hierarchy, confirm an action, or orient the user? | If it only decorates, omit it. |
| **Frequency** | How often does the user trigger it per session? | High-frequency interactions (typing, hovering lists, clicking tabs) need near-instant transitions (<150ms). Low-frequency actions (opening modals, completing checkouts) can afford richer choreography (200–350ms). |
| **Direct manipulation** | Is the user dragging, swiping, or touching the element? | Direct interactions require continuous 1:1 tracking with momentum preservation, never static duration easings. |

## Duration and timing budgets

| Scale | Target duration | Scenarios |
|---|---|---|
| **Micro** | 100–150ms | Button press, hover highlight, checkbox toggle, icon micro-rotation |
| **Component** | 180–260ms | Dropdowns, tooltips, toasts, accordion panels, popovers |
| **Macro / container** | 250–350ms | Dialog overlays, slide-over drawers, route transitions |
| **Sluggish (>400ms)** | Avoid | Exceeding 400ms feels laggy unless tied to active physics gestures |

Exits should be faster than entrances; a frequent action over 350ms is a defect.

## Exponential easing and spring physics

Use the timing model that matches whether the transition is autonomous or interactive.

### Exponential ease-out curves (autonomous transitions)

- **Enter:** fast start, gradual deceleration. Prefer exponential ease-out curves: `cubic-bezier(0.16, 1, 0.3, 1)` (ease-out-expo), ease-out-quart, or ease-out-quint. `ease-out` is the minimum fallback.
- **Exit:** slow start, accelerating exit, faster than entry: `cubic-bezier(0.7, 0, 0.84, 0)` or `ease-in`.
- **Never use ease-in for entering content:** it delays the moment the user sees the result.
- **Avoid bounce/elastic easing** for utilitarian UI: dated overshoot reads as toy-like and delays interaction. Reserve subtle spring overshoot (under 5%) for playful accents only.
- **Linear** is reserved for continuous spinners and opacity-only fades; spatial movement needs deceleration.

### Springs (interactive / gesture-driven)

Springs calculate motion from velocity, stiffness, and damping. Use a spring or velocity-preserving model when:

- An interaction can be interrupted mid-flight.
- The user imparts velocity through drag or swipe release.
- Elements should settle naturally without arbitrary millisecond timers.

Typical spring profiles:

| Profile | Stiffness | Damping | Mass | Character |
|---|---|---|---|---|
| Snappy | 420 | 34 | 0.8 | Responsive, efficient, no bounce; productivity tools and frequent actions |
| Gentle | 220 | 26 | 1.0 | Soft deceleration, smooth arrival; editorial reading views |
| Tactile | 360 | 22 | 0.9 | Subtle 3–5% overshoot; toggles and playful micro-interactions only |

## Transform and clip-path discipline

Animate only properties handled by the compositor:

- **Allowed:** `transform` (`translate3d`, `scale`, `rotate`), `opacity`, and `clip-path` where GPU-accelerated.
- **Prohibited for motion:** `width`, `height`, `top`, `left`, `margin`, `padding`, `border-width`. These trigger layout and paint work on every frame.
- **Never `transition: all`:** list exact properties. Use `transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 150ms ease`.
- **Reveals and expansions:** use `clip-path` or CSS `grid-template-rows: 0fr` → `1fr` instead of animating `height: auto`.

## State interruptibility

Animations must never lock the interface or restart abruptly when a new event arrives:

- Clicking a closing dropdown reverses its trajectory smoothly without jumping to the start frame.
- Pass current velocity into a new spring target; do not restart from zero.
- Avoid unconditional `animation-fill-mode: forwards` hacks that desynchronize layout from the visual position.
- Preserve pointer capture and handle `pointercancel` for drag gestures.

## Reduced motion and autoplaying controls

- Always honor `@media (prefers-reduced-motion: reduce)`: disable non-essential motion or replace movement with a brief opacity fade or instant state change. Do not merely shorten movement.
- Keep meaningful indicators (spinner, progress bar, drag preview) when motion carries state; disable decorative parallax, hero entrances, rotational spins, and bouncing reveals.
- Autoplaying motion lasting more than 5 seconds alongside content needs pause, stop, or hide controls.
- Prefer CSS animations/transitions and the Web Animations API over heavy JavaScript animation loops.
- Honor `prefers-contrast` and `forced-colors`; avoid relying on animation for meaning.

## Decision table

| Need | Choose |
|---|---|
| Button press or hover feedback | CSS transform/opacity, 100–150ms, explicit properties |
| Dropdown, popover, toast | CSS transition or Web Animations API, 180–260ms exponential ease-out |
| Accordable height reveal | CSS grid rows `0fr` → `1fr` |
| Draggable sheet with release velocity | Spring with velocity continuity and rubber-band bounds |
| Shared element between routes | View Transitions API as progressive enhancement with reduced-motion branch |
| Long decorative loop | Don't; add real progress or remove it. If longer than 5s, add pause/stop/hide |
| Interrupted closing animation | Reverse from current state/velocity, never jump to start |
| Touch hover | Scope hover styles to fine pointers; use pressed state for touch |

## Code review format

| Before | After | Operational impact |
|---|---|---|
| `transition: all 0.3s ease;` | `transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 150ms ease;` | Prevents layout thrash on unrelated properties |
| Animate `height: auto` in JS | CSS Grid `grid-template-rows` or `clip-path` reveal | Keeps frame rate without forced reflow |
| Modal pops in with 500ms bounce | 220ms exponential ease-out, scale `0.97 → 1`, opacity `0 → 1` | Removes visual distraction and allows immediate interaction |
| Decorative loop runs forever | Stop, or add pause/stop/hide after 5s | Meets user control expectations |
