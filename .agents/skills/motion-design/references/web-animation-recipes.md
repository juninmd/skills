# Web Animation Recipes

Production-ready patterns using CSS transitions, CSS animations, the Web Animations API, and native platform primitives.

## Contents
- CSS-only accordion and height reveal
- Native dialog and popover entry
- Staggered list transitions
- Shared indicators and View Transitions
- Tactile micro-interactions
- Reduced-motion fallbacks
- Explicit transition properties
- Decision table

## CSS-only accordion and height reveal

Avoid animating `height: auto` directly. Use CSS Grid row interpolation; prefer it over `interpolate-size: allow-keywords` (limited availability) and pair `@starting-style` + `transition-behavior: allow-discrete` only for discrete entry transitions with graceful fallback.

```html
<div class="accordion-item">
  <button class="accordion-trigger" aria-expanded="false" aria-controls="panel-1">Toggle section</button>
  <div class="accordion-content" id="panel-1">
    <div class="accordion-inner">
      <p>Collapsible text content without layout thrashing.</p>
    </div>
  </div>
</div>

<style>
.accordion-content {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 220ms cubic-bezier(0.16, 1, 0.3, 1);
}
.accordion-content[data-open="true"] { grid-template-rows: 1fr; }
.accordion-inner { overflow: hidden; }
</style>
```

Click handlers update `aria-expanded` and `data-open`; keyboard behavior follows native button activation.

## Native dialog and popover entry

Use native `<dialog>` and `popover` for top-layer surfaces, then animate opacity and transform only.

```css
dialog, [popover] {
  opacity: 0;
  transform: translateY(8px) scale(0.98);
  transition: opacity 160ms ease, transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
}
dialog:open, [popover]:popover-open { opacity: 1; transform: translateY(0) scale(1); }
@starting-style {
  dialog:open, [popover]:popover-open { opacity: 0; transform: translateY(8px) scale(0.98); }
}
```

If the browser lacks `@starting-style`, the surface still appears instantly; never gate usability on entry motion.

## Staggered list transitions

Stagger only small, infrequent collections. Use CSS custom properties for delay and cap total stagger under about 250ms.

```css
.item {
  animation: item-in 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
  animation-delay: calc(var(--index, 0) * 35ms);
}
@keyframes item-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .item { animation: none; }
}
```

Do not stagger long lists or increment delay without a cap; the user should not wait to see the content.

## Shared indicators and View Transitions

Animate an active tab indicator with `transform` inside a fixed-size wrapper, or use the View Transitions API as progressive enhancement.

```js
const update = () => setActive(next);
if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
  update();
} else {
  document.startViewTransition(update);
}
```

Name shared elements with `view-transition-name` and keep transitions interruptible; never block navigation on an animation.

## Tactile micro-interactions

Buttons, switches, and loading placeholders give immediate, dimension-neutral CSS feedback on compositor properties:

```css
.interactive-tap {
  transition: transform 120ms cubic-bezier(0.16, 1, 0.3, 1), opacity 120ms ease;
}
.interactive-tap:active { transform: scale(0.97); }
@media (hover: hover) and (pointer: fine) {
  .interactive-tap:hover { transform: translateY(-1px); }
}

.switch-thumb {
  transition: transform 160ms cubic-bezier(0.16, 1, 0.3, 1);
}
[aria-checked="true"] .switch-thumb { transform: translateX(1.25rem); }

.skeleton {
  position: relative;
  overflow: hidden;
}
.skeleton::after {
  content: "";
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.16), transparent);
  animation: shimmer 1.4s ease-in-out infinite;
}
@keyframes shimmer { to { transform: translateX(100%); } }
@media (prefers-reduced-motion: reduce) {
  .skeleton::after { animation: none; opacity: 0; }
}
```

Keep pressed and toggled states dimension-neutral; do not change border width, padding, or font weight on interaction.

## Reduced-motion fallbacks

When `prefers-reduced-motion: reduce` is active:

1. Disable non-essential movement, parallax, large transforms, and looping decorative animations.
2. Replace needed feedback with instantaneous state or a brief opacity fade.
3. Keep meaningful progress indicators and drag previews.

```css
@media (prefers-reduced-motion: reduce) {
  .panel { transition: opacity 120ms linear; }
  * { scroll-behavior: auto !important; }
}
```

## Explicit transition properties

Never write `transition: all`; list exact properties and use design tokens.

```css
:root {
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --dur-fast: 140ms;
  --dur-normal: 220ms;
}
.drawer {
  transition: transform var(--dur-normal) var(--ease-out), opacity var(--dur-fast) ease;
}
```

## Decision table

| Interaction | Recipe |
|---|---|
| Accordion or disclosure | CSS grid rows `0fr` → `1fr` with `aria-expanded` |
| Modal or popover | Native dialog/popover plus transform/opacity entry |
| Small list arrival | Capped CSS stagger; no stagger on long lists |
| Active tab indicator | Shared transform or View Transition |
| Press feedback | Scale 0.97, 120ms, no layout properties |
| Reduced motion | Disable movement, keep opacity or instant change |
| Large loop or >5s motion | Pause/stop/hide control plus reduced-motion branch |
