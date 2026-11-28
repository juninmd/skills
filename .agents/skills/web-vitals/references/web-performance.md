# Web Performance Diagnostics and Fixes

Open when iterating on a specific failing Core Web Vital (LCP, INP, or CLS) after field data at p75 has named the target metric. For thresholds, RUM setup, and CrUX caveats, see [vitals-and-field-data.md](vitals-and-field-data.md).

## Cause Routing

| Failing | Look at | Usual cause |
|---|---|---|
| LCP | TTFB, then resource discovery | Slow server; hero image found late in a stylesheet or via JS; lazy-loaded LCP element |
| INP | Long tasks, main-thread work | Hydration, oversized bundles, synchronous event handlers, third-party scripts; lists re-rendering thousands of nodes per keystroke |
| CLS | Elements without reserved space | Images with no dimensions, injected banners/ads, late webfont swap, content inserted above the viewport |

## Lab Diagnostics

Use lab runs for fast iteration and regression gates, never for final real-user verdicts.

```bash
# Lab pass, mobile emulation — for iteration, not for verdicts
npx lighthouse https://example.com --preset=perf --form-factor=mobile --quiet

# Which requests block first paint
npx lighthouse https://example.com --only-audits=render-blocking-resources

# Server phases: is TTFB the problem before anything renders?
curl -sS -o /dev/null -w 'dns %{time_namelookup} connect %{time_connect} tls %{time_appconnect} ttfb %{time_starttransfer} total %{time_total}\n' https://example.com
```

## Fixes That Move Metrics

```html
<!-- LCP: discoverable early, prioritized, correctly sized, never lazy -->
<img src="/hero.avif" width="1200" height="630" fetchpriority="high" alt="...">

<!-- Preload only when the parser cannot discover the URL early (CSS/JS image or font) -->
<link rel="preload" as="font" type="font/woff2" href="/inter.woff2" crossorigin>

<!-- CLS: reserve the box before the bytes arrive -->
<img src="/thumb.jpg" width="400" height="300" style="aspect-ratio:4/3;height:auto" alt="...">
```

```css
/* INP on long lists: skip style, layout, and paint of offscreen items; `auto` remembers real size */
.grid > .card {
  content-visibility: auto;
  contain-intrinsic-size: auto 168px auto 320px;
}

/* Fonts: avoid invisible text and minimize late layout swap */
@font-face {
  font-family: "Inter";
  src: url("/inter.woff2") format("woff2");
  font-display: swap;
}
```

## Reading a Browser CPU Profile

In a CDP `Profiler` capture, `(program)` is native work outside JS: style recalculation, layout, and paint. When it dominates, JavaScript edits cannot move the metric; reduce DOM work instead (`content-visibility: auto`, fewer DOM nodes, no animations on offscreen items).

Measure an interaction in headless Chromium as the time from dispatching the event to `requestAnimationFrame` plus `setTimeout(0)`: next frame painted, a reliable lab proxy for INP.

## Budgets and Third-Party Scripts

- **Third-party tags** spend your main-thread budget on someone else's code. Load them after interactive, or drop them, and re-audit periodically because upstream tag updates silently regress INP.
- **Hydration** is real main-thread work. Prefer server-rendered static regions and hydrate only interactive islands.
- **CI budgets** on bundle size and lab vitals catch regressions on pull requests rather than in quarterly CrUX reviews.
- Hand off server/query bottlenecks to `performance-engineering`, component refactors to `frontend-engineering`, and cloud/LLM spend to `finops-cost`.
