# Frontend Review, Testing, and Visual Evidence

## Contents
- Review dimensions
- Behavior-driven tests
- Browser verification
- Visual evidence
- Automated audit gate
- Output format
- Stop and rules
- Checklist

## Review dimensions

Lead with concrete findings at `path/file:line SEVERITY - Description and required fix.`

| Severity | Meaning |
|---|---|
| **Blocker** | Security flaw, broken primary workflow, hydration crash, inaccessible critical path |
| **Major** | User-facing defect, layout shift or drift, keyboard trap, unreadable contrast, waterfall or heavy bundle |
| **Minor / Nit** | Polish, minor accessibility improvement, maintainability, local cleanup |

Check accessibility (keyboard flow, visible focus, names, semantics), layout (overlap, clipping, overflow, layout shift), responsiveness (320–390px and wide desktop), content resilience, console/network cleanliness, hydration, and performance budgets.

## Behavior-driven tests

Test user-observable behavior using accessible queries — role, label, text — rather than brittle CSS selectors, class names, or internal component state.

```tsx
// Prefer
await user.type(screen.getByLabelText("Email"), "ana@example.com");
await user.click(screen.getByRole("button", { name: "Save email" }));
expect(screen.getByRole("status")).toHaveTextContent("Email saved");

// Avoid
fireEvent.change(container.querySelector(".input-3"), { target: { value: "x" } });
expect(wrapper.state().saved).toBe(true);
```

- Assert why behavior matters: state transitions, validation, preserved input, rollback, and accessibility.
- Cover negative and edge cases: empty, null, boundary, unicode, long strings, partial failure, retry, concurrent updates, timezone.
- Keep one focused test per user outcome; avoid snapshotting entire markup as the only assertion.
- Run unit, integration, and accessibility checks with the repository's test runner; hand broad E2E suite design to `test-engineering`.

## Browser verification

Verify critical flows in a real browser before sign-off:

- Zero uncaught console errors and zero failed network requests (including 4xx/5xx for expected API fixtures).
- Keyboard-only operability with visible focus at every stop, including dialogs, menus, and route changes.
- Responsive layout integrity at desktop (≥1280px) and narrow mobile (320–390px), plus 200% text resize.
- Exercise loading, empty, error, partial, success, disabled, focus, and overflow states with seeded data.
- Check that the production build, not only the dev server, is clean.

```bash
pnpm run build
pnpm exec playwright test --reporter=line          # or the repository's E2E command
```

```js
const errors = [];
page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
page.on("pageerror", (error) => errors.push(error.message));
await page.goto("http://localhost:3000/checkout");
// ... exercise the flow ...
expect(errors).toEqual([]);
```

## Visual evidence

Any UI or frontend change MUST be verified visually with real before/after screenshots:

- Capture the same route, seeded data, and viewport before and after.
- Cover desktop and mobile viewports (for example 1280×800 and 390×844); cover light and dark themes when the product supports both.
- Capture interactive states: focus, error, empty, loading, and overflow/extreme content.
- Walk the full page top to bottom for sticky overlaps, dead space, horizontal scroll, and clipped text.
- Attach or link reviewer-accessible captures; do not paste local `/tmp` paths as evidence.
- For per-screen audits and declutter passes, hand off to `frontend-ui-audit`.

## Automated audit gate

Before opening a PR, run and report: lint, typecheck, unit/integration tests, E2E tests for critical flows, accessibility checks (axe or equivalent), anti-pattern/slop checks, production build, and the web Vitals/bundle budget check if the repo has one. A passing scanner does not replace keyboard and visual checks.

```bash
pnpm run lint && pnpm run typecheck && pnpm run test && pnpm run build
rg -n 'outline:\s*none|transition:\s*all|innerHTML|dangerouslySetInnerHTML|v-html|user-scalable=no' src app
```

## Output format

1. Findings first with severity and file location.
2. Evidence: commands with real output lines, screenshots or capture paths, and any state/viewport/theme matrix.
3. Unverified paths named explicitly; never claim a check that was not run.

## Stop

- Only the dev build was checked, or the console/network log is noisy and dismissed.
- A visual claim has no before/after capture covering desktop and mobile (and dark mode when supported).
- A test asserts internal implementation instead of user-observable behavior.
- A Blocker or Major finding ships without a fix or explicit owner.

## Rules

- Behavior changes need a meaningful check; bug fixes start with a failing reproduction.
- Do not lower a threshold or skip a check to pass; fix the defect or report the blocker.
- Every screenshot is tied to a state, viewport, theme, and commit.
- Record real command output; never invent a pass.
- Hand field metrics to `web-vitals`, motion audits to `motion-design`, and per-screen visual audits to `frontend-ui-audit`.

## Checklist

- [ ] Findings reported with severity and exact file/line.
- [ ] Behavior tests assert user-observable outcomes with accessible queries.
- [ ] Edge, negative, and failure states covered.
- [ ] Real-browser flow checked with zero console errors and failed requests.
- [ ] Keyboard-only and responsive checks pass at desktop and mobile widths.
- [ ] Before/after screenshots cover desktop, mobile, light/dark where supported, and key states.
- [ ] Lint, typecheck, tests, accessibility, anti-pattern scan, and production build pass.
- [ ] Unverified paths and environments named explicitly.
