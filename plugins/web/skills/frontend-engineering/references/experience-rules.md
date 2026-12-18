# Experience Rules

Open when shaping an interactive flow or checking whether a UI claim has enough evidence. The standard is simple: the user does the minimum work, every state is designed, and every claim is backed by an observation.

## Minimize User Effort

- Start from what the user already has: reuse saved values, recent choices, and data already on screen before asking again.
- Make the common path one decision or one action; move advanced options behind a disclosure instead of front-loading a form.
- Preserve input across errors, retries, navigation, and session refresh. Losing typed work is a failure even when the save action failed cleanly.
- Prefer sensible defaults with a visible way to change them over empty required fields.
- Keep labels, buttons, and status messages in the user's words; avoid asking the user to translate implementation concepts.
- Remove steps that exist only for the interface's convenience: extra confirmations for reversible actions, duplicate submits, and dead-end disabled controls.

## Complete Interactive State Coverage

Design these states before the happy path. A screen is unfinished while any row is missing or untested.

| State | Required behavior |
|---|---|
| Loading or wait | Show feedback for waits that cross the perception threshold, keep layout stable, and give progress plus cancel for long operations |
| Empty | Separate first-run emptiness from zero search results; explain what belongs here and offer the creating or clearing action |
| Error | State the cause, preserve the user's work, say whether retry is automatic, and expose the fixing action |
| Cancel | Abort the in-flight request, stop pending indicators, restore the prior controls, and ignore late responses |
| Retry | Reuse the same inputs safely, show pending state without duplicate submits, and keep the failure visible until resolved |
| Optimistic rollback | Snapshot before mutating, restore the snapshot on failure, and show a visible failure notice instead of a silent revert |

Also cover forbidden, disabled, partial, stale, and offline states when they can occur; if a state is impossible, write down why.

## Minimum Evidence per UI Claim

| Claim | Minimum evidence to attach or report |
|---|---|
| Works on mobile | Rendered check at a narrow viewport and a desktop viewport, or screenshots of both |
| Keyboard accessible | Keyboard-only path through the flow, visible focus at each stop, and accessible names checked |
| Loading and slow network work | A delayed or throttled request showing the wait state and layout stability |
| Error, cancel, and retry work | A forced failure or abort showing preserved input, stopped indicator, and recovery action |
| Optimistic update is safe | A forced server failure showing rollback and visible feedback |
| No hydration or console errors | Production build run with console output captured and clean |
| No clipping or overflow | Long text, zoom, and edge data checked at the relevant breakpoints |
| Copy is complete | Every state's text observed on screen, including empty, error, pending, and success messages |

A screenshot, test output, or recorded observation names the state and viewport; a verbal summary without an artifact is not evidence. Attach the artifact to the review or report the exact check that produced it.

## Stop

- Only the happy path is implemented or tested.
- Cancel, retry, or optimistic rollback has no failure path or late-response guard.
- A UI claim is reported without an observed check or artifact.
- An error discards user input or says only that something went wrong.
- A disabled control has no explanation and no path forward.

## Checklist

- [ ] The primary task is one clear path with defaults and no unnecessary fields or confirmations.
- [ ] Loading, empty, error, cancel, retry, and optimistic rollback are designed and exercised.
- [ ] Late responses cannot overwrite the current view; cancel restores controls cleanly.
- [ ] Every error preserves input, names the cause, and offers the fixing action.
- [ ] Each UI claim cites a concrete check or artifact, including a clean production console.
