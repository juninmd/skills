# Tailwind CSS v4 with Vite

Use when wiring Tailwind v4 into a Vite project. This file covers the package, the Vite plugin, and the CSS entry only. Tokens, namespaces, migration, and class detection belong to [tailwind-v4](tailwind-v4.md).

## Contents
- Install
- Vite config
- CSS entry
- Verify

## Install
```bash
npm install tailwindcss @tailwindcss/vite
```

Remove `postcss-import`, `autoprefixer`, and `@tailwindcss/postcss` from a Vite project; the Vite plugin replaces the PostCSS pipeline.

## Vite config
```ts
// vite.config.ts
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [tailwindcss()],
});
```

Register the plugin once. Do not also create a `postcss.config.js` that loads `@tailwindcss/postcss`; two pipelines compile the stylesheet twice and disagree on source detection.

## CSS entry
```css
@import "tailwindcss";
```

Import that stylesheet from the app entry (`main.tsx` or `main.ts`). Do not add `@tailwind base`, `@tailwind components`, or `@tailwind utilities`; v4 uses the single `@import`.

## Verify
```bash
npx vite build
```

The build succeeds and the emitted CSS contains the utilities used by the app. If a class is missing, check source detection in [tailwind-v4](tailwind-v4.md) before touching the Vite config.

## Sources
- Tailwind CSS Vite installation - https://tailwindcss.com/docs/installation/using-vite - plugin package, `plugins: [tailwindcss()]`, and the single `@import` entry.
