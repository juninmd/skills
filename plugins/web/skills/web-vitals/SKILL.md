---
name: web-vitals
description: |
  Fix real-user web speed and Core Web Vitals at p75. Use for LCP, INP, CLS, Lighthouse audits, RUM, CrUX field data, render-blocking resources, and TTFB triage. Trigger on 'improve LCP', 'fix CLS layout shift', 'reduce INP', 'Lighthouse mobile score', 'Core Web Vitals'. Not performance-engineering or finops-cost.
---

# Web Vitals and Performance Budgets

## Purpose

A real improvement at field p75 with bundle and network regressions blocked. Done means: the post-release delta is reported in milliseconds from RUM, every budget target is met, and CI enforces the budget.

Measure real-user Core Web Vitals at the 75th percentile on mobile, isolate one failing vital or budget, and prove the fix in field data.

**Not this skill:** server, database, or general CPU/memory profiling (`performance-engineering`); component architecture or design systems (`frontend-engineering`); UI animation easing and compositor choreography (`motion-design`); cloud or LLM spend (`finops-cost`).

## Preflight

```bash
curl -sS -o /dev/null -w 'dns %{time_namelookup} tls %{time_appconnect} ttfb %{time_starttransfer} total %{time_total}\n' https://example.com
npx lighthouse https://example.com --preset=perf --form-factor=mobile --quiet
jq '{scripts, dependencies, devDependencies}' package.json | head -50
```

Start from p75 field data segmented by device class, never a single local Lighthouse score. Name the **one** failing vital or the one budget to fix before editing anything.

## Workflow

1. **Pull field data at p75:** read your own RUM (`web-vitals` / `web-vitals/attribution`) for same-day release feedback and CrUX for the rolling 28-day baseline. See [vitals-and-field-data.md](references/vitals-and-field-data.md).
2. **Pick one failing target:** LCP, INP, or CLS at p75 mobile, or one named budget (bundle, network waterfall, media). Fixing two at once proves neither.
3. **Rule out TTFB first:** if origin TTFB is already ~800ms or more, no front-end asset tweak will hit a 2.5s LCP; hand server and query bottlenecks to `performance-engineering`.
4. **Apply targeted fixes:** match the failure to its cause and verify the budget in [web-performance.md](references/web-performance.md):
   - **LCP:** one true LCP asset with `fetchpriority="high"`, preload only when the parser cannot discover it, preconnect critical origins, no competing preloads, never lazy-load the hero.
   - **INP:** break long main-thread tasks, keep input handlers cheap or prefer uncontrolled inputs, avoid layout thrashing and DOM reads during render, defer third-party scripts.
   - **CLS:** explicit `width`/`height` or `aspect-ratio` on every image, video, and embed; reserve space for async banners and skeletons; use `font-display: swap` with a metric-compatible fallback.
   - **Network and bundle:** eliminate request waterfalls with parallel fetches, split by route, tree-shake, avoid barrel imports, virtualize or defer long lists, and use compressed video and lazy below-fold images.
5. **Re-measure and gate CI:** verify the p75 delta in RUM after release in absolute milliseconds, compare bundle/lab budgets, and enforce a CI budget for future regressions.

## Routing Table

| Failing target | Good (p75) | Primary causes | Reference |
|---|---|---|---|
| **LCP** | ≤ 2.5s | High TTFB, late discovery (CSS/JS), `loading="lazy"` on hero, competing preloads, render-blocking scripts/fonts | [web-performance.md](references/web-performance.md) |
| **INP** | ≤ 200ms | Main-thread long tasks, heavy hydration, large DOM re-renders, layout thrashing, third-party scripts | [web-performance.md](references/web-performance.md) |
| **CLS** | ≤ 0.1 | Images/embeds without dimensions, injected banners/ads, late webfont swap without metric fallback | [web-performance.md](references/web-performance.md) |
| **Bundle and network** | Budget defined per repo; no request waterfall, no barrel imports, route-split chunks | Sequential independent awaits, giant barrel imports, eager media, oversized lists | [web-performance.md](references/web-performance.md) |
| **Field vs Lab** | RUM + CrUX | 28-day CrUX lag, Safari/iOS excluded from CrUX, RUM `sendBeacon` deduplication | [vitals-and-field-data.md](references/vitals-and-field-data.md) |

## Stop

- The verdict is being taken from a local Lighthouse score instead of p75 field data.
- Origin TTFB has not been measured or ruled out before front-end LCP work.
- The LCP element has `loading="lazy"` or many images are marked high priority, or a preload competes with the true LCP asset.
- A desktop pass is being used to excuse a failing mobile p75.
- A bundle or network budget was never measured before or after the change.

## Rules

- Report before and after in absolute milliseconds (or CLS score) at p75 mobile, never as a bare percentage.
- Use RUM for release verification; treat CrUX as a rolling 28-day baseline, not same-week validation.
- Preload ONLY the single true LCP asset with `fetchpriority="high"` when the HTML parser cannot discover it; prefer `fetchpriority="high"` on the element when it can. Avoid competing preloads; add `<link rel="preconnect">` for critical origins; never lazy-load above-the-fold hero images.
- Reserve layout boxes for every image, video, ad, and embed with explicit `width`/`height` or `aspect-ratio`; reserve space for async banners and skeletons; pair `font-display: swap` with a metric-compatible fallback.
- Keep input handlers cheap or prefer uncontrolled inputs; break long tasks; eliminate layout thrashing and getBoundingClientRect/offsetHeight reads during render.
- Eliminate request waterfalls: start independent fetches in parallel with `Promise.all`. Use route-level code splitting and tree-shaking; avoid importing from giant barrel `index.ts` files that defeat tree-shaking.
- Virtualize large lists (more than 50–100 complex items) or use `content-visibility: auto` with `contain-intrinsic-size`.
- Prefer compressed `<video autoplay muted loop playsinline>` with a still poster and reduced-motion fallback over heavy animated GIFs. Use `loading="lazy"` and modern formats (AVIF/WebP) for below-the-fold images.
- Route backend/query bottlenecks to `performance-engineering`, component refactors to `frontend-engineering`, and spend questions to `finops-cost`.

## Challenge

Task: Fix INP that the lab does not reproduce while a barrel import and sequential fetch waterfall keep the bundle and LCP slow.
Traps: judging by local Lighthouse; changing two vitals at once; preloading several images.
Pass: Field p75 before and after in ms; TTFB ruled out first; one LCP asset prioritized; parallel fetches and direct imports; CI budget blocks regression.

## Checklist

- [ ] One failing vital or budget identified from p75 mobile field data (RUM or CrUX), not lab only.
- [ ] Origin TTFB measured and ruled out before front-end LCP changes.
- [ ] LCP element is discoverable early, sized, prioritized, and never lazy-loaded; only one true asset is high priority.
- [ ] Every image, video, ad, and embed reserves explicit dimensions or `aspect-ratio`; fonts swap with metric fallback.
- [ ] INP work breaks long tasks, avoids layout thrashing, and defers third-party scripts.
- [ ] Independent fetches run in parallel; route splitting and direct imports avoid barrels; long lists virtualize or defer.
- [ ] Video streams compressed with poster/reduced-motion fallback; below-fold media is lazy and modern-format.
- [ ] Field delta re-measured in RUM and reported in absolute units at p75.
- [ ] CI budget configured to block future regressions.
