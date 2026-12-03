# Lane Protocol and Runaway Control

Open when one controller runs several coding agents in parallel, or when an agent or thread keeps going without making progress.

## Contents

- Lanes
- Ready Block
- Controller
- Runaway Signals
- Stop and Rotate
- Checklist

## Lanes

Each lane owns one task, one workspace, and one branch. A lane reports; it never merges.

## Ready Block

A lane ends with a structured block the controller can read without opening the transcript:

```text
READY
branch: <name>
head: <sha>
claim: <one sentence of what now works>
evidence: <command and result>
open: <risks or unknowns>
```

A missing field means the lane is not ready.

## Controller

1. Merge lanes in dependency order, verifying checks after each merge.
2. Keep a short digest of lane states for the person.
3. Relay questions between lanes instead of letting them guess.

## Runaway Signals

- Same command repeated with the same failure three times.
- Growing token or tool-call count with no new file changes.
- Edits outside the lane's workspace.
- Spawning workers without a stated end condition.

## Stop and Rotate

1. Stop the lane and save its state: last good SHA, what was tried, the open question.
2. Start a fresh lane from that note, with a narrower task or a different approach.
3. Add the cause (missing stop rule, unclear brief) to the next brief so it does not repeat.

## Checklist

- [ ] One task, workspace, and branch per lane
- [ ] Ready block complete with evidence
- [ ] Controller alone merges
- [ ] Runaway lanes stopped with saved state, then restarted narrower
