# Tailwind CSS v4

Use when the project runs Tailwind 4.x and the task changes tokens, utilities, theme behavior, or build wiring. Vite plugin wiring and the CSS entry live in [vite-tailwind-v4](vite-tailwind-v4.md); this file owns the CSS-first configuration, migration traps, and class detection. Design-token layering belongs to [design-systems](design-systems.md).

## Contents
- Version gate
- Install and entry
- `@theme` tokens
- Theme namespaces
- Custom utilities and variants
- Class detection
- Migration table: v3 to v4
- v4.2 additions
- Quality rules
- Stop

## Version gate
| Constraint | Rule |
|---|---|
| Browsers | v4 targets Safari 16.4+, Chrome 111+, Firefox 128+. A project that must support older browsers stays on v3.4. |
| Node for the upgrade tool | 20 or newer: `npx @tailwindcss/upgrade`. Run it on a fresh branch and review the diff before committing. |
| Build tool | Use exactly one integration: `@tailwindcss/vite`, `@tailwindcss/postcss`, `@tailwindcss/cli`, or `@tailwindcss/webpack` (added in 4.2). |
| Preprocessors | Sass, Less, and Stylus are not supported with v4. Convert to plain CSS or keep v3.4. |

## Install and entry
`@import "tailwindcss";` replaces the three v3 directives:

```css
/* Wrong: v3 directives */
@tailwind base;
@tailwind components;
@tailwind utilities;

/* Right: v4 entry */
@import "tailwindcss";
```

- PostCSS: remove `postcss-import` and `autoprefixer`; v4 handles both. Keep `@tailwindcss/postcss` as the only Tailwind plugin.
- `@import` rules must come first in the stylesheet, before any other at-rule or selector.

## `@theme` tokens
Design tokens are CSS variables in a top-level `@theme` block. Each variable in a known namespace generates utilities.

```css
@import "tailwindcss";

@theme {
  --color-mint-500: oklch(0.72 0.11 178);
  --font-display: "Geist", sans-serif;
  --breakpoint-3xl: 120rem;
  --spacing: 0.25rem;
  --animate-wiggle: wiggle 1s ease-in-out infinite;

  @keyframes wiggle {
    0%, 100% { transform: rotate(-3deg); }
    50% { transform: rotate(3deg); }
  }
}
```

- `@theme` must be top-level. Nesting it under a selector or a media query is not allowed.
- Use `:root` for plain variables that must **not** create utilities (for example a one-off chart color read by JavaScript).
- `@theme` variables are emitted only when used. `@theme static { ... }` always emits them; keyframes defined outside `@theme` are always emitted.
- Reference tokens with plain `var(--color-mint-500)` in CSS. Avoid `theme()` dot notation such as `theme(colors.mint.500)`. If `theme()` is unavoidable (media queries), name the variable: `theme(--breakpoint-xl)`.
- A JavaScript config is no longer auto-detected. Load it explicitly with `@config "../../tailwind.config.js";`. The `corePlugins`, `safelist`, and `separator` keys are unsupported; use `@source inline()` for safelisting.
- `@theme inline { --font-sans: var(--font-inter); }` when a theme variable references another variable. Without `inline`, the utility resolves `var()` at the definition site and can pick up the wrong value.

## Theme namespaces
| Namespace | Generates | Example token |
|---|---|---|
| `--color-*` | `bg-*`, `text-*`, `border-*`, `fill-*` | `--color-mint-500` |
| `--font-*` | `font-*` families | `--font-display` |
| `--breakpoint-*` | responsive variants (`3xl:`) | `--breakpoint-3xl` |
| `--spacing` | spacing scale used by padding, margin, gap | `--spacing: 0.25rem` |
| `--animate-*` | `animate-*`; put `@keyframes` inside `@theme` | `--animate-wiggle` |

- Override one default by redefining it. Clear one namespace with `--color-*: initial;`; clear every namespace with `--*: initial;`.
- Add a token to the right namespace. `--mint-500` in `:root` is just a variable; `--color-mint-500` in `@theme` is what creates `bg-mint-500`.

## Custom utilities and variants
`@utility` replaces the v3 `@layer utilities` block and participates in variants.

```css
/* Wrong: v3 form; variants like hover: no longer apply */
@layer utilities {
  .tab-4 { tab-size: 4; }
}

/* Right: v4 custom utility */
@utility tab-4 {
  tab-size: 4;
}
```

- Custom variant: `@custom-variant dark (&:where(.dark, .dark *));` for a class strategy, or `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));` for a data attribute.
- v4 `hover` only applies under `@media (hover: hover)`. To restore tap-to-hover on touch devices, declare `@custom-variant hover (&:hover);` and accept that touch users see sticky hover.
- Plugins load from CSS: `@plugin "@tailwindcss/typography";`.
- In a Vue/Svelte `<style>` block or a CSS module, add `@reference "../../app.css";` before `@apply` or theme variables, so the file reads the theme without re-emitting Tailwind's CSS.
- Prefer CSS variables or a component to an `@apply` cluster. `@apply` hides which tokens a component uses and cannot express states as clearly as a variant.

## Class detection
Tailwind scans source files as plain text for complete class tokens. It does not execute JavaScript, so a class assembled at runtime never exists in the output.

```tsx
// Wrong: no complete token in the source; none of these are generated
<div className={`bg-${color}-500`} />
<div className={isActive ? "text-" + tone : ""} />

// Right: map the prop to complete literal strings
const tone = {
  danger: "bg-red-500",
  info: "bg-blue-500",
} as const;
<div className={tone[variant]} />
```

- Auto-detection ignores `.gitignore`d files, `node_modules`, and binaries. A component library consumed from `node_modules` must be added: `@source "../node_modules/@acme/ui";`.
- Disable auto-detection with `@import "tailwindcss" source(none);`, then add only the paths you want.
- Exclude a path with `@source not "../src/legacy";`.
- Safelist classes that only exist in data: `@source inline("underline");`. Brace expansion is supported: `@source inline("{hover:,focus:,}bg-red-{50,{100..900..100},950}");`.
- Do not join fragments (`"bg-" + color`) even inside a `cn()` call; the scanner never sees a complete token. Pass whole class names to `cn()`.

## Migration table: v3 to v4
| v3 | v4 | Why it changed |
|---|---|---|
| `shadow-sm` | `shadow-xs` | the scale shifted down one step |
| `shadow` | `shadow-sm` | same |
| `drop-shadow-sm` | `drop-shadow-xs` | same |
| `drop-shadow` | `drop-shadow-sm` | same |
| `blur-sm` | `blur-xs` | same |
| `blur` | `blur-sm` | same |
| `rounded-sm` | `rounded-xs` | same |
| `rounded` | `rounded-sm` | same |
| `outline-none` | `outline-hidden` | v4 `outline-none` really sets `outline-style: none` |
| `ring` | `ring-3` | default ring width is now 1px |
| no explicit border color | add `border-gray-200` | default border and ring color is `currentColor` |
| `bg-gradient-to-r` | `bg-linear-to-r` | new `bg-radial` and `bg-conic` join it |
| `bg-black bg-opacity-50` | `bg-black/50` | opacity utilities removed; use the slash modifier |
| `!flex` | `flex!` | important modifier moved to the end |
| `first:*:pt-0` | `*:first:pt-0` | stacked variants apply left to right; reverse order-sensitive stacks |
| `bg-[--brand]` | `bg-(--brand)` | CSS variables in arbitrary values use parentheses |
| `grid-cols-[max-content,auto]` | `grid-cols-[max-content_auto]` | underscores separate arbitrary values, not commas |
| `transform-none` after `scale-*` | `scale-none` | `rotate-*`, `scale-*`, `translate-*` set individual properties |
| `space-x-*` / `divide-*` spacing | `gap-*` on flex/grid | the sibling selectors changed |

- Prefix syntax also changed: `@import "tailwindcss" prefix(tw);` then `tw:flex`, where the prefix is a variant-style `tw:` instead of the v3 `tw-flex`.

## v4.2 additions
- New neutral palettes: `mauve`, `olive`, `mist`, `taupe`.
- Logical-property utilities: `pbs-*`, `pbe-*`, `mbs-*`, `mbe-*`, `inline-*`, `block-*`, `inset-s-*`, `inset-e-*`, `border-bs-*`, `font-features-*`.
- `start-*` and `end-*` are deprecated in favour of `inset-s-*` and `inset-e-*`. Use logical utilities when direction matters so RTL does not need a mirrored class set.

## Quality rules
- Group tokens in one `@theme`. Put colors in OKLCH; do not sprinkle arbitrary hex values through markup.
- Extract repeated utility clusters into framework components, not `@apply`. One token system, one place to change it.
- Let `prettier-plugin-tailwindcss` order classes; do not hand-sort in review.
- Use `cn()` (`clsx` plus `tailwind-merge`) for conditional overrides in component libraries so the last conflicting class wins.
- Prefer `size-*` to `w-* h-*` pairs, `min-h-dvh` to `h-screen` on mobile, and `motion-safe:` / `motion-reduce:` around animation.
- Keep `container` customization in `@utility container { margin-inline: auto; padding-inline: 2rem; }`; the JS `container` config key is gone.
- Use the `dark` custom variant above rather than the old `darkMode` config key.

## Stop
- The project must support a browser older than the v4 baseline. Stay on v3.4; do not ship a polyfill for the generated CSS.
- A class name is built by concatenation or interpolation. Stop and replace it with a literal mapping before debugging the build.
- A token sits in `:root` but is expected to generate a utility. Move the ones that must generate utilities into `@theme`.
- `@theme` is nested in `:root`, a selector, or a media query. Move it to the top level.
- The migration diff still contains `tailwind.config.js` options for `corePlugins`, `safelist`, or `separator`. They are unsupported; rewrite them.

## Sources
- Tailwind theme variables - https://tailwindcss.com/docs/theme - `@theme`, namespaces, `inline`, `static`, keyframes, and clearing namespaces.
- Tailwind upgrade guide - https://tailwindcss.com/docs/upgrade-guide - browser baseline, upgrade tool, renamed utilities, important and variant order, prefix syntax.
- Detecting classes in source files - https://tailwindcss.com/docs/detecting-classes-in-source-files - plain-text scanning, `@source`, `@source not`, `@source inline`, `source(none)`.
- Tailwind dark mode - https://tailwindcss.com/docs/dark-mode - `@custom-variant dark` forms.
- Tailwind releases - https://github.com/tailwindlabs/tailwindcss/releases - 4.2 logical utilities and neutral palettes.
- wshobson/agents tailwind-design-system - https://github.com/wshobson/agents - token grouping, class-detection, and component-extraction rules adapted in own words.
- rekryt/skill-tailwind - https://github.com/rekryt/skill-tailwind - migration and custom-utility organization ideas adapted in own words.
