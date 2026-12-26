# Motion Audit and Remediation

Workflow for auditing UI motion across an application, identifying opportunities and performance bottlenecks, and authoring remediation plans.

## Contents
- Audit phase 1: codebase inventory
- Audit phase 2: high-impact opportunities
- Audit phase 3: over-animation and jank
- Motion quality rubric
- Remediation plan template
- Decision table

## Audit phase 1: codebase inventory

Sweep the repository for existing animation configurations and libraries:

1. **Package scan:** search `package.json` for motion, spring, or animation libraries; note which one the repository already uses.
2. **CSS inspection:** search styles for `transition: all`, keyframe declarations, layout property transitions, and `animate-*` classes.
3. **Motion inventory:** list every transition/animation with its job, duration, easing, properties, and reduced-motion handling.
4. **Reduced-motion check:** verify `@media (prefers-reduced-motion)` or an equivalent hook exists globally and in custom components, including decorative and seasonal overlays.
5. **Autoplay check:** find loops or autoplaying motion lasting longer than 5 seconds alongside content; confirm pause/stop/hide controls.
6. **Decorative overlay check:** find ambient, seasonal, and textured layers; confirm `pointer-events: none`, low opacity, stacking behind interactive surfaces, zero intersection with buttons, badges, or readable copy, and disabled under reduced motion.

```bash
rg -n "transition:\s*all" src/
rg -n "transition:.*(height|width|top|left|margin|padding)" src/
rg -n "prefers-reduced-motion|animation:|@keyframes" src | head -40
rg -n "pointer-events:\s*none|seasonal|ambient|decorative.*overlay" src | head -40
```

## Audit phase 2: high-impact opportunities

| Opportunity | Symptom | High-craft treatment |
|---|---|---|
| **Tab swapping** | Active indicator jumps or flickers | Shared indicator sliding with `transform` or View Transition |
| **List filtering** | Cards teleport into new grid slots | Short exit fade/scale (0.95) and bounded enter; no layout animation |
| **Drawer/sheet reveal** | Modal appears with no spatial orientation | Slide from screen edge with spring; dim backdrop; interruptible |
| **Button state transition** | Label swaps abruptly to "Saved" or "Loading…" | Cross-fade label in a fixed-width button; keep dimensions stable |
| **Collapsible sections** | FAQ jumps open instantly | CSS Grid rows `0fr → 1fr` reveal |
| **Shared element transition** | Detail view feels disconnected | View Transitions API as progressive enhancement |

## Audit phase 3: over-animation and jank

- **Sluggish timers:** any interaction transition over 350ms without gesture physics.
- **Excessive bounce:** springs oscillating more than once or twice on utilitarian inputs, modals, and buttons.
- **Uncapped stagger:** long lists where each item's delay makes the bottom wait seconds.
- **Decorative loops:** background motion competing with content; anything >5s needs pause/stop/hide.
- **Decorative overlays:** ambient or seasonal layers crossing buttons, badges, or readable copy, intercepting pointer events, or ignoring reduced motion.
- **Forced synchronous layouts:** JS animation loops measuring dimensions every tick.
- **Layout/paint properties:** transitions on `width`, `height`, `top`, `left`, `margin`, `padding`, or `transition: all`.

## Motion quality rubric

Score 1 (poor) to 5 (excellent) across five dimensions:

| Dimension | Standard |
|---|---|
| **Purpose** | Motion explains hierarchy or state change without ornamental friction |
| **Performance** | Compositor-driven (`transform`, `opacity`, `clip-path`); holds 60/120fps; no layout thrash |
| **Responsiveness** | 100–250ms for direct actions; exponential ease-out on arrivals; 1:1 gesture tracking |
| **Interruptibility** | Immediate response when the user reverses or interrupts mid-flight; velocity preserved |
| **Accessibility** | Complete fallback under `prefers-reduced-motion`; gesture alternatives; autoplay controls |

## Remediation plan template

| Priority | Component | Issue | Proposed solution | Effort |
|---|---|---|---|---|
| **P0** | `src/components/NavigationDrawer.tsx` | Animates `left` and `width`, dropping frames on mobile | Refactor to `transform: translateX()` with explicit transition | 1h |
| **P0** | Global CSS | `* { transition: all .2s }` causes typing lag | Remove global rule; apply targeted transitions | 30m |
| **P0** | `src/components/Modal.tsx` | No reduced-motion path | Add reduced-motion query; replace movement with fade/instant | 30m |
| **P1** | `src/components/FilterableList.tsx` | Items pop abruptly | Exit fade/scale with capped 150ms duration | 2h |
| **P1** | `src/components/Modal.tsx` | 600ms bounce delays focus | 220ms exponential ease-out, scale 0.97→1, opacity 0→1 | 1h |
| **P2** | `src/components/Carousel.tsx` | Swipe-only navigation | Add previous/next buttons and keyboard arrows | 1h |

## Decision table

| Finding | Priority | Action |
|---|---|---|
| Layout property or `transition: all` | P0 | Move to transform/opacity or grid rows; list images |
| Missing reduced-motion path | P0 | Add reduced-motion branch in the same change |
| Gesture-only action | P0 | Add click/tap and keyboard alternative |
| Autoplay >5s without pause | P0 | Add pause/stop/hide control |
| Seasonal/ambient overlay crosses controls or ignores reduced motion | P0 | Move behind content with `pointer-events: none`; keep low opacity; disable under reduced motion |
| Sluggish transition >350ms on frequent action | P1 | Shorten; exponential ease-out for arrival |
| Uncapped stagger on long list | P1 | Cap total stagger or stagger only first few items |
| Bounce/elastic on utilitarian UI | P2 | Replace with exponential ease-out curve |
| Missing shared continuity on detail open | P2 | Add View Transition or shared transform indicator |
