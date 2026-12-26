# Web Performance Diagnostics and Fixes

## Contents
- Cause routing
- Lab analysis
- LCP fixes
- INP fixes
- CLS fixes
- Bundle and network budgets
- Media loading
- CPU profile and third parties
- CI budgets
- Decision table
- Stop and rules

Open when iterating on a specific failing Core Web Vital (LCP, INP, CLS) or budget after p75 field data named the target. For thresholds, RUM setup, and CrUX caveats, see [vitals-and-field-data.md](vitals-and-field-data.md).

## Cause routing

| Failing | Look at | Usual cause |
|---|---|---|
| LCP | TTFB, then resource discovery | Slow server; hero image found late in CSS or JS; lazy-loaded LCP element; competing preloads |
| INP | Long tasks, main-thread work | Hydration, oversized bundles, synchronous event handlers, third-party scripts; lists re-rendering thousands of nodes per keystroke; DOM reads during render |
| CLS | Elements without reserved space | Images without dimensions, injected banners/ads, late webfont swap without metric fallback, content inserted above viewport |
| Bundle | Chunk graph and imports | Giant barrel `index.ts`, eager heavy client components, no route splitting, heavy media |

## Lab analysis

Use lab runs for fast iteration and regression gates, never for final real-user verdicts.

```bash
# Lab pass, mobile emulation — for iteration, not for verdicts
npx lighthouse https://example.com --preset=perf --form-factor=mobile --quiet

# Which requests block first paint
npx lighthouse https://example.com --only-audits=render-blocking-resources

# Server phases: is TTFB the problem before anything renders?
curl -sS -o /dev/null -w 'dns %{time_namelookup} connect %{time_connect} tls %{time_appconnect} ttfb %{time_starttransfer} total %{time_total}\n' https://example.com
```

## LCP fixes

- Prefer `fetchpriority="high"` on the single true LCP element when the parser discovers it. Reserve `<link rel="preload">` for resources the parser cannot discover early (a font or a CSS/JS-referenced image), and preload only that one asset. Avoid competing preloads; add `<link rel="preconnect">` for critical origins.
- Never set `loading="lazy"` on the LCP element, and never mark many elements high priority.
- Serve a correctly sized AVIF or WebP with explicit `width`/`height`; eliminate redirect chains and render-blocking scripts.
- For critical fonts: `font-display: swap` with a metric-compatible fallback (`size-adjust`, `ascent-override`, `descent-override`) and preload only the used subset.

```html
<!-- LCP: discoverable early, prioritized, correctly sized, never lazy -->
<img src="/hero.avif" width="1200" height="630" fetchpriority="high" alt="…">

<!-- Preload only when the parser cannot discover the URL early (CSS/JS image or font) -->
<link rel="preload" as="font" type="font/woff2" href="/inter.woff2" crossorigin>
<link rel="preconnect" href="https://cdn.example.com">
```

## INP fixes

- Avoid long main-thread tasks: break work into chunks, yield with `scheduler.yield()` where supported or `setTimeout`, and move non-urgent work after paint.
- Keep controlled input handlers cheap; prefer uncontrolled inputs where state is not needed per keystroke. Virtualize or defer heavy lists.
- Eliminate layout thrashing: batch DOM reads, then writes; never call `getBoundingClientRect()` or `offsetHeight` during render or in animation loops.
- Hydrate only interactive islands; defer or drop third-party tags after interactive.
- Use CSS transitions/animations or the Web Animations API instead of JS animation loops; keep motion on `transform` and `opacity`.

```css
/* INP on long lists: skip style, layout, and paint of offscreen items */
.long-list > .row {
  content-visibility: auto;
  contain-intrinsic-size: auto 168px auto 320px;
}
```

## CLS fixes

- Explicit `width` and `height` or `aspect-ratio` on every `<img>`, `<video>`, iframe, and embed.
- Reserve space for async banners, ads, and skeletons; never insert content above the current viewport without a reserved box.
- Pair web fonts with `font-display: swap` and a metric-compatible fallback to reduce reflow.

```html
<img src="/thumb.jpg" width="400" height="300" style="aspect-ratio:4/3;height:auto" alt="…">
```

## Bundle and network budgets

- **Eliminate request waterfalls:** start independent fetches together with `Promise.all` (or `Promise.allSettled` for partial success) instead of sequential `await`s. Dependent child fan-out uses `Promise.all(ids.map(...))`, never `for ... await`.
- **Route-level code splitting and tree-shaking:** keep route bundles small; load heavy non-critical client components on demand. Avoid importing from giant barrel `index.ts` files that defeat tree-shaking; import direct module paths or documented subpaths and preload on intent.
- **Virtualize or defer large lists:** virtualize more than 50–100 complex items, or use `content-visibility: auto` with `contain-intrinsic-size`. Measure before virtualizing because it affects find-in-page, anchors, and print.
- **Set a budget per repository:** define limits for initial JS/CSS, route chunks, fonts, and images in CI (`size-limit`, bundler analyzer, or Lighthouse CI). Fail the pull request when a budget regresses; do not raise a budget to pass without explaining the tradeoff.
- Defer analytics, chat, and other third-party scripts until after interaction; re-audit them because upstream updates silently regress INP.

```ts
// Wrong: sequential round trips
const user = await getUser(id);
const orders = await getOrders(id);

// Right: parallel fetch
const [user, orders] = await Promise.all([getUser(id), getOrders(id)]);
```

## Media loading

- Prefer compressed `<video autoplay muted loop playsinline>` with a still poster image over heavy animated GIFs. Stop or pause autoplaying motion longer than 5 seconds that sits alongside content, and provide a reduced-motion fallback (static poster or opacity change).
- Below-the-fold images use `loading="lazy"` and modern formats (AVIF, WebP) with `width`/`height`; above-the-fold media never lazy-loads.
- Do not ship huge unoptimized images in HTML or CSS backgrounds; use responsive `srcset`/`sizes` and a CDN transform where available.
- Use `preconnect` for critical origins; avoid preloading many assets. Prioritize the single true LCP asset.

## CPU profile and third parties

In a CDP `Profiler` capture, `(program)` is native work outside JS: style recalculation, layout, and paint. When it dominates, JavaScript edits cannot move the metric; reduce DOM work (`content-visibility: auto`, fewer DOM nodes, no animations on offscreen items).

Measure an interaction in headless Chromium as the time from dispatching the event to `requestAnimationFrame` plus `setTimeout(0)`: next frame painted, a reliable lab proxy for INP.

## CI budgets

- Budget initial JS/CSS, route chunks, image weight, and lab vitals on pull requests; preview real user results through RUM.
- Fail on regressions in bundle budget or lab LCP/CLS/INP; treat lab as a gate, field as truth.
- Hand off server/query bottlenecks to `performance-engineering`, component refactors to `frontend-engineering`, and cloud/LLM spend to `finops-cost`.

## Decision table

| Symptom | Fix |
|---|---|
| LCP image discovered late | Add `fetchpriority="high"` on the element; preload only if parser cannot discover it; remove lazy loading |
| Several images preloaded | Keep the single true LCP asset; drop the rest |
| Slow TTFB | Fix server/query/caching first; hand to `performance-engineering` |
| INP high on typing | Make input handler cheap, use uncontrolled input or `useDeferredValue`, virtualize list |
| Style/layout dominant in profile | Reduce DOM work, avoid layout thrashing, use `content-visibility` |
| CLS from hero or font | Add explicit dimensions; use `font-display: swap` plus metric fallback |
| Bundle grows per route | Import directly instead of barrel; dynamic import heavy components; audit deps |
| Sequential fetches | Start promises together; `Promise.all` or `Promise.allSettled` |
| Heavy animated hero | Use compressed `<video>` with poster/reduced-motion fallback; avoid GIF |
| Offscreen list jank | Virtualize above 50–100 complex rows or use `content-visibility: auto` |

## Stop

- The verdict is taken from lab alone, or more than one vital is changed at once.
- The LCP element is lazy-loaded or several assets compete for high priority.
- A request waterfall or barrel import remains in the critical path.
- A budget was lowered or raised without measuring before and after.

## Rules

- Field p75 mobile is truth; lab is for iteration and regression gates.
- Prioritize one LCP asset, reserve every media box, and break long tasks.
- Prefer direct imports, parallel fetches, route splitting, and deferred third-party scripts.
- Report absolute milliseconds and CLS score, never bare percentages.
- Hand server bottlenecks to `performance-engineering`, UI structure to `frontend-engineering`, motion to `motion-design`.
