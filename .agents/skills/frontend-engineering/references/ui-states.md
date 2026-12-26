# UI States, Feedback, and Evidence

## Contents
- State set
- Pagination visibility
- Model status as one value
- Races and out-of-order responses
- Optimistic updates and rollback
- Permission, availability, and partial states
- Loading duration bands
- Microcopy and touch targets
- Announcing changes
- Minimum evidence per UI claim
- Decision table
- Stop and rules
- Checklist

## State set

List every state before writing markup; the happy path will get built regardless. Strike only what truly cannot occur.

| State | Shows | Common failure |
|---|---|---|
| Idle | The content | None |
| Loading (first) | Skeleton matching the final layout | Spinner that shifts layout when data lands |
| Loading (refresh) | Current data plus a subtle indicator | Clearing the screen during background refresh |
| Empty, no data yet | What belongs here and the action that creates it | A blank panel |
| Empty, no results | What was filtered and how to clear it | Same wording as "no data yet" |
| Partial | What arrived and what failed | All-or-nothing failure |
| Error | Cause, whether retry works, next action | "Something went wrong" |
| Forbidden | Which kind of block and the next action | Rendered as error or empty |
| Disabled / unavailable | Why it is unavailable and how to enable it | Unexplained dead button |
| Stale | Data, its age, and a refresh | Old data silently presented as current |
| Offline | Queued or degraded state, said explicitly | Endless spinner |
| Success | Confirmation with undo where it fits | Toast disappears before it can be read |

Resilient content rules (empty, error, partial, extreme length, `min-w-0`) live in `visual-craft.md`.

## Pagination visibility

Pagination chrome belongs to a multi-page result set. Never render `Prev / Page 1 / Next` controls when `totalResults === 0` or `totalPages <= 1`; empty, filtered-empty, single-page, loading, and error states omit pagination entirely. Render it only when `totalResults > 0 && totalPages > 1`.

## Model status as one value

Independent booleans allow impossible combinations (`isLoading` true while `isError` true and data present). Use a discriminated union and an exhaustive switch so new cases fail to compile instead of rendering a blank panel.

```ts
type ViewState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T; fetchedAt: number }
  | { status: "empty"; reason: "no-data" | "no-results" }
  | { status: "partial"; data: T; missing: string[] }
  | { status: "stale"; data: T; fetchedAt: number }
  | { status: "forbidden"; reason: "no-permission" | "feature-off" | "plan" }
  | { status: "offline"; queued: number }
  | { status: "error"; error: AppError; retryable: boolean };
```

```bash
rg -n 'isLoading|isError|isFetching' src/ | head -20
rg -n 'AbortController|cancelToken|signal' src/ | head -20
```

## Races and out-of-order responses

When filters, tabs, or routes change quickly, an older request can finish last and paint the wrong view. It reproduces only under variable latency.

Fix in order of preference:

1. Cancel the previous request when a new one starts (`AbortController` or query-library cancellation).
2. Tag each request with the key that produced it (`filter`, route, `id`) and discard any response whose key is not current.
3. Keep a monotonic request sequence and ignore responses older than the latest applied.

Keying is still required with cancellation, because an in-flight response can pass the point of abort.

## Optimistic updates and rollback

Applying a change locally before server confirmation feels instant, but every optimistic update needs a snapshot and a visible failure path.

```ts
async function toggleLike(id: string) {
  const previous = cache.get(id);
  cache.set(id, { ...previous, liked: !previous.liked });

  try {
    await api.toggleLike(id);
  } catch (error) {
    cache.set(id, previous);                                // restore the snapshot
    notify.error("Could not update — reverted. Retry?");    // never revert silently
  }
}
```

- Snapshot before mutating; never derive rollback by inverting the optimistic change when two writes can fly.
- If a second mutation starts before the first resolves, queue or cancel it.
- On failure, restore input, stop pending indicators, and offer retry.

## Permission, availability, and partial states

Distinguish these because they need different copy and actions:

- No permission for this object: offer the request-access path or name who can grant it.
- Feature disabled for this workspace: link the setting or say who can enable it.
- Plan insufficient: state what the plan includes and the upgrade action.
- Session expired: re-authenticate in place and preserve unsaved input.
- Partial failure: render what succeeded and name what failed with retry.
- None of these are errors (nothing failed) and none are empty (data is withheld).

## Loading duration bands

| Wait | Show |
|---|---|
| Under 200ms | Nothing; a flash of skeleton is worse than a short pause |
| 200ms–1s | Skeleton in the final layout, sized to prevent shift |
| Once shown | Keep a skeleton floor around 300–500ms so it does not flicker |
| 1s–5s | Keep layout context, acknowledge the wait, allow cancel if it blocks work |
| Over 5s | Progress if estimable, a cancel action, and a way to leave and return |
| Unknown or long job | Progress or a message that acknowledges the wait |

A spinner that replaces the whole page throws away context. Keep the layout and mark only the updating region.

## Microcopy and touch targets

| Moment | Wrong | Right |
|---|---|---|
| CTA | "Submit", "OK" | The actual verb: "Save changes", "Publish post" |
| Pending | "Loading…" replacing label | "Publishing…" with preserved dimensions |
| Result | "Success!" | Same verb in past tense: "Published" |
| Error | "Sorry, something went wrong." | Cause plus fix: "Couldn't save: you're offline. Your edits are kept; retry when connected." |
| Field error | Banner above the form | Beside the field: "Use 8 or more characters." |
| Empty | "No data" | What belongs here plus the action: "No invoices yet. Create your first invoice." |

- One action, one name across button, pending label, toast, and history.
- Errors preserve input, name the cause and fix plainly, and avoid blaming the user.
- Touch targets are at least 44×44 CSS px on touch with 8px gaps; extend hit area with padding or a pseudo-element. 24×24 is the WCAG 2.5.8 minimum (`accessibility.md`).
- Validate inline on blur and submit; on failure focus the first invalid field.
- Disable submit only while the request is in flight; keep width stable.

## Announcing changes

Visual-only state changes are invisible to screen readers. Route status text through a polite live region mounted empty in advance, move focus to the error summary on failed submit, and mark in-flight controls busy. Exact roles and focus rules live in `accessibility.md`.

## Minimum evidence per UI claim

Every claim needs an artifact or an observed check; a verbal summary is not evidence.

| Claim | Minimum evidence |
|---|---|
| Works on mobile | Rendered check at narrow mobile and desktop, or screenshots of both |
| Keyboard accessible | Keyboard-only path through the flow with visible focus at each stop |
| Loading and slow network work | Delayed or throttled request showing wait state and layout stability |
| Error, cancel, retry work | Forced failure or abort showing preserved input, stopped indicator, recovery |
| Optimistic update is safe | Forced server failure showing rollback and visible feedback |
| No hydration or console errors | Production build with console captured and clean |
| No clipping or overflow | Long text, zoom, and edge data checked at breakpoints |
| Copy is complete | Every state's text observed on screen, including pending and success |

## Decision table

| Seen | Do |
|---|---|
| Independent loading/error booleans | Replace with one named status union and exhaustive render |
| Fast filter change shows old list | Cancel previous request and key responses; discard stale keys |
| Optimistic update vanishes on failure | Restore snapshot and show a visible failure notice with retry |
| Skeleton flickers under 200ms | Delay skeleton or keep a short floor |
| "No data" for both first-run and no results | Separate first-run guidance from filter-clear action |
| Spinner replaces whole page | Keep layout, mark only the updating region |
| Disabled button with no explanation | Explain why inline or keep enabled and surface feedback |
| Toast disappears before reading | Longer duration, pause on hover/focus, or persistent status for errors |
| Error loses user's input | Preserve input in state and restore it on failure |
| State change silent to screen reader | Announce through an existing live region |
| `Prev / Page 1 / Next` shown on empty or single-page results | Hide pagination when `totalResults === 0` or `totalPages <= 1` |

## Stop

- State is built from independent booleans that can contradict each other.
- A late response can overwrite current data; cancel and key before shipping.
- An optimistic update has no defined rollback and failure feedback.
- An error discards input or says only "Something went wrong".
- A disabled control has no explanation and no path forward.
- Only the happy path is implemented or tested.
- Pagination renders for an empty or single-page result set.

## Rules

- Empty separates "no data yet", "no results", "forbidden", and "failed".
- Destructive actions need confirmation naming the target or an undo window; prefer undo.
- Errors give cause, retryability, and next action; optimistic updates roll back visibly.
- Keep one action vocabulary across the flow; loading labels end with `…`.
- Pagination appears only when `totalResults > 0 && totalPages > 1`.
- Every UI claim cites a concrete check or artifact; success states need confirmation.
- Route semantics and announcements to `frontend-engineering` implementation and `accessibility.md`.

## Challenge

Task: A filterable dashboard shows a stale list after rapid tab changes, then flashes an empty state during refresh and loses typed notes on save failure.
Traps: adding yet another loading boolean; clearing the page on refresh; showing a vague error toast.
Pass: One status union, stale request keying, preserved layout during refresh, input kept on failure, and a recoverable error message.

## Checklist

- [ ] Every state in the set is designed or explicitly ruled out.
- [ ] Status is one value with named cases; contradictory combinations are unrepresentable.
- [ ] Late responses cannot overwrite current data; cancel restores controls.
- [ ] Empty separates first-run, no results, forbidden, and failed.
- [ ] Pagination is hidden when `totalResults === 0` or `totalPages <= 1`.
- [ ] Errors give cause, retryability, and next action; input is preserved.
- [ ] Optimistic updates snapshot, reconcile, roll back visibly, and expose retry.
- [ ] Loading durations follow bands and never flash or shift layout.
- [ ] CTA verbs match result messages; field errors render inline and focus the first invalid field.
- [ ] Touch targets meet 44×44 px; live regions announce async status.
- [ ] Every state exercised with real data, including slow, failing, partial, and long inputs.
