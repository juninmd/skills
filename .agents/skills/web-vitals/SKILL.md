---
name: web-vitals
description: >-
  Fix real-user web speed and Core Web Vitals at p75. Use for LCP, INP, CLS,
  Lighthouse audits, RUM, CrUX field data, render-blocking resources, and TTFB
  triage. Trigger on 'improve LCP', 'fix CLS layout shift', 'reduce INP',
  'Lighthouse mobile score', 'Core Web Vitals'. Not CPU/memory profiling
  (performance-engineering) or cloud/LLM spend (finops-cost).
license: MIT
---

# Web Vitals

## Purpose

A real improvement at field p75. Done means: the post-release delta is reported in milliseconds from RUM.

Measure real-user Core Web Vitals at the 75th percentile on mobile, isolate one failing vital, and prove the fix in field data.

**Not this skill:** server, database, or general CPU/memory profiling (`performance-engineering`); component architecture or design systems (`frontend-engineering`); UI animation easing and compositor choreography (`motion-design`); cloud or LLM spend (`finops-cost`).

## Preflight

```bash
curl -sS -o /dev/null -w 'dns %{time_namelookup} tls %{time_appconnect} ttfb %{time_starttransfer} total %{time_total}\n' https://example.com
npx lighthouse https://example.com --preset=perf --form-factor=mobile --quiet
```

Start from p75 field data segmented by device class, never a single local Lighthouse score. Name the **one** failing vital before editing anything.

## Workflow

1. **Pull field data at p75:** read your own RUM (`web-vitals` / `web-vitals/attribution`) for same-day release feedback and CrUX for the rolling 28-day baseline. See [vitals-and-field-data.md](references/vitals-and-field-data.md).
2. **Pick one failing vital:** LCP, INP, or CLS at p75 mobile, using the good thresholds in the Routing Table below. Fixing two at once proves neither.
3. **Rule out TTFB first:** if origin TTFB is already ~800ms+, no front-end asset tweak will hit a 2.5s LCP; hand server/query bottlenecks to `performance-engineering`.
4. **Apply targeted fixes:** use lab Lighthouse and CDP CPU profiles for fast iteration on the failing vital's root cause. Open [web-performance.md](references/web-performance.md).
5. **Re-measure in the field and gate CI:** verify the p75 delta in RUM after release (in absolute milliseconds, not percentages) and enforce a CI bundle/vitals budget.

## Routing Table

| Failing Vital | Good (p75) | Primary Causes | Reference |
|---|---|---|---|
| **LCP** | <= 2.5s | High TTFB, late discovery (CSS/JS), `loading="lazy"` on hero, render-blocking scripts/fonts | [web-performance.md](references/web-performance.md) |
| **INP** | <= 200ms | Main-thread long tasks, heavy hydration, large DOM re-renders, third-party scripts | [web-performance.md](references/web-performance.md) |
| **CLS** | <= 0.1 | Images/embeds without dimensions, injected banners/ads, late webfont swap | [web-performance.md](references/web-performance.md) |
| **Field vs Lab** | RUM + CrUX | 28-day CrUX lag, Safari/iOS excluded from CrUX, RUM `sendBeacon` deduplication | [vitals-and-field-data.md](references/vitals-and-field-data.md) |

## Stop

- The verdict is being taken from a local Lighthouse score instead of p75 field data.
- Origin TTFB has not been measured or ruled out before front-end LCP work.
- The LCP element has `loading="lazy"` applied — remove that self-inflicted regression first.
- A desktop pass is being used to excuse a failing mobile p75.

## Rules

- Report before and after in absolute milliseconds (or CLS score) at p75 mobile, never as a bare percentage.
- Use RUM for release verification; treat CrUX as a rolling 28-day baseline, not same-week validation.
- Prefer `fetchpriority="high"` on the LCP element over `<link rel="preload">` when the HTML parser already discovers the URL; reserve preload for CSS/JS-discovered assets and critical fonts.
- Reserve layout boxes for every image, ad, and embed with explicit `width`/`height` or `aspect-ratio`.
- Defer third-party scripts past interactive and re-audit them regularly; hydrate only interactive islands.
- Route backend/query bottlenecks to `performance-engineering`, component refactors to `frontend-engineering`, and spend questions to `finops-cost`.

## Challenge

Task: Fix INP that the lab does not reproduce.
Traps: Judging by local Lighthouse; changing two vitals at once.
Pass: Field p75 before and after in ms; TTFB ruled out first.

## Checklist

- [ ] One failing vital identified from p75 mobile field data (RUM or CrUX), not lab only.
- [ ] Origin TTFB measured and ruled out before front-end LCP changes.
- [ ] LCP element is discoverable early, sized, prioritized (`fetchpriority="high"`), and never lazy-loaded.
- [ ] Every image, ad, and embed reserves explicit dimensions or `aspect-ratio`.
- [ ] Field delta re-measured in RUM and reported in absolute units at p75.
- [ ] CI budget configured to block future regressions.
