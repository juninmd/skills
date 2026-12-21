# Delivery state contract
`starting-dev` owns research, prototype, plan, and implement; `finishing-dev` owns finalize and readiness. Stage names refer to local procedures, not installed phase skills.

The workspace is `<tmpdir>/starting-dev/<session-id>/` (`$TMPDIR`, `$env:TEMP`, or `/tmp`; a generated unique id when the client exposes no session id). It holds `loop-state.json`, `tasks.md`, and the stage artifacts, and is never inside the repository, so nothing needs a `.gitignore` entry or can be committed by accident.

Create it for sustained delivery or an already tracked task. A new session cannot guess an old session id: resume from the path recorded in the [session handoff](session-handoff.md) or given by the user, and ask when several workspaces match. Record the workspace path in the handoff before ending a session.

```json
{
  "issue": null,
  "slug": "2026-09-07-example",
  "stage": "research",
  "awaiting": null,
  "artifacts": [],
  "branch": null,
  "pr": null,
  "rounds": {},
  "success": { "type": "test", "command": "pnpm test src/example.test.ts", "path": null },
  "executor": null,
  "verifier": null,
  "maxAttempts": 3,
  "skipped": [],
  "scratch": [],
  "parked": null,
  "updated": "2026-09-07T00:00:00Z",
  "notes": ""
}
```

| Field | Contract |
|---|---|
| `stage` | research, prototype, plan, implement, finalize, parked, or done |
| `awaiting` | Null, or a concrete unanswered decision; elapsed time is never an answer |
| `artifacts` | Existing files relative to the workspace; append after writing |
| `branch`, `pr` | Verified branch and PR identifier; PR is set only after finishing review and authorized publication |
| `rounds` | Stage iterations; repeated attempts without new evidence are a stall |
| `success` | How the current cycle is known to be done. `type` is `test`, `build`, `lint`, `command`, `file`, `review`, or `manual`; `command` holds the exact invocation for the first four, `path` the expected file for `file` |
| `executor`, `verifier` | Who implements and who declares success; never the same agent. See [proof-design.md](proof-design.md) for choosing what the verifier checks |
| `maxAttempts` | Attempts per cycle before escalating to the user, default 3 |
| `skipped` | Bypassed stages with reasons; independent final review cannot be skipped |
| `scratch` | Exact owned temporary paths/worktrees; not permission to delete |
| `parked` | Null, or `{ "reason": "...", "options": ["..."], "resume": "<exact command>", "resumeStage": "...", "parkedAt": "<ISO>" }` when the task is parked |
| `updated`, `notes` | Last change timestamp and concise rationale |

One writer owns state at a time. Write artifacts first, state last. Re-read after each stage. Resume from disk plus repository evidence; never advance a gate from conversational memory alone. Starting at plan is valid for a routine fix or dictated approach; record skipped research/prototype and why.

| Condition | Action |
|---|---|
| Missing/corrupt state in existing workspace | Preserve artifacts; resolve intended state and identity before repair |
| Multiple matching loops | Ask which is active; do not combine histories |
| Gate already answered explicitly | Record the actual answer and clear the pending condition |
| Stage unchanged without progress | Report the stall and evidence; do not loop blindly |
| Failing check | Keep stage, fix within scope, rerun; report unresolved blocker |
| `maxAttempts` reached | Stop and escalate with the last failure reason and the hypotheses tried; never keep retrying silently |
| `success.type` is `manual` | Pause the loop; show the failure or result before asking pass/fail; never resolve it on the user's behalf |
| Final PR ready | Record readiness evidence; done does not mean merged or deployed |
| Work paused or blocked on a decision | Park the task with reason, options, resume command, and `resumeStage`; never mark done |
| Parked task discovered by a scan | Report it; never auto-pick it up; wait for the explicit resume command |
| Abandoned task | Record cancellation only on explicit user direction; cleanup only owned artifacts with required authority |

## Parking and Resuming

Parking is an explicit state, not an omission. Use it when work cannot proceed without a decision, a credential, a dependency, or a time window, and stopping must not lose the path back.

1. Finish the current atomic step, write artifacts, then set `"stage": "parked"` and fill `parked`:

```json
"parked": {
  "reason": "needs owner decision on retry policy",
  "options": ["cap retries at 3", "exponential backoff with cap"],
  "resume": "cd /repo && git checkout feat/retry && pnpm test src/retry.test.ts",
  "resumeStage": "implement",
  "parkedAt": "2026-09-07T12:00:00Z"
}
```

2. Record `reason` as a concrete blocker, `options` as the choices the owner must pick from, and `resume` as an exact runnable command that re-enters the task. Never park with an empty resume command or an elapsed-time wait.
3. **A parked item is never auto-picked-up.** New sessions, loop scans, git preflight, and handoff readers report parked workspaces and stop; they do not resume them because the branch is clean, because time passed, or because another task resembles it.
4. Resume only when the user explicitly runs the recorded `resume` command or names the parked item and asks to continue. On resume, re-read the repository and artifacts, verify the branch/PR still match, clear `parked`, restore `stage` to `resumeStage`, and update `updated`.
5. If the recorded options changed while parked, update `parked.options` before resuming; do not silently choose an option the user did not approve.

A criterion changed from research to plan must have a documented reason and appropriate user direction. Do not hide dropped requirements in state. Human choices and publication authorization remain valid across stage transitions.
