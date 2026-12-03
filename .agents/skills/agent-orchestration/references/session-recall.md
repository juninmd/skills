# Session Recall and Decision Trail

Open when resuming work after a gap, summarizing what changed since the person last looked, or when a long run needs an auditable record of why it chose what it chose.

## Contents

- Preflight
- Rebuild the Context
- The Recap Capsule
- Catch-Up Reply
- Decision Trail
- Stop
- Rules
- Checklist

## Preflight

```bash
git status --short && git log --oneline -10
gh pr list --author "@me" --state all --limit 10 --json number,title,state,mergedAt
```

```powershell
git status --short; git log --oneline -10
gh pr list --author "@me" --state all --limit 10 --json number,title,state,mergedAt
```

The transcript says what was intended; the repository and the PR list say what actually happened. When they disagree, the repository wins.

## Rebuild the Context

1. Read live state first: working tree, branch, open and recently closed PRs, last CI result.
2. Read the conversation or notes next, newest first, stopping once the thread of the current task is clear.
3. Hand bulk reading (long logs, many PRs, large transcripts) to a worker and keep only its summary in the main thread. Raw output the main thread never needed is context it can no longer spend.
4. Tag every thread of work with its real state before reporting it.

| Tag | Meaning |
|---|---|
| `[merged #N]` | landed on the default branch |
| `[open #N]` | PR exists, not merged |
| `[reverted #N]` | landed, then undone |
| `[local]` | edits exist only in the working tree |
| `[idea]` | discussed, nothing written |

## The Recap Capsule

Keep it small enough to read in ten seconds.

- At most five bullets of what happened, each carrying its state tag.
- At most five open problems, worst first.
- Exactly one next move, phrased as an action.

If a sixth bullet feels necessary, two of the first five are the same thread; merge them.

## Catch-Up Reply

When the person returns after being away, answer in plain words and change nothing.

1. Say what changed since their last message, as outcomes rather than steps.
2. List every decision waiting on them. Each entry gets a recommended pick and the risk of that pick.
3. Offer a visual only when it is built from facts you captured (a real diff, a real run); never draw from memory.
4. Stay read-only: a catch-up that also edits files hides changes behind a summary.

## Decision Trail

For runs where someone will audit the reasoning later, append one line per decision to a log kept outside the repository.

```text
timestamp<TAB>phase<TAB>decision<TAB>why<TAB>evidence<TAB>result
```

- Append only. A wrong entry gets a correcting entry, never an edit.
- `evidence` is a command, SHA, file path, or URL a reader can open. "Looked fine" is not evidence.
- At the end, compare the log with the transcript: any decision in the transcript missing from the log, and any log entry the transcript contradicts, goes into the report.
- Let a reviewer who did not make the decisions read the log and finish with a section named for what deserves attention.

## Stop

- The recap would need facts you cannot verify: report them as unknown instead of filling the gap.
- The log would hold secrets or personal data: record a pointer instead.

## Rules

- Live state beats memory of state.
- A tag is a claim; check it before writing it.
- One next move, not a menu, unless the choice belongs to the person.
- The trail records decisions and evidence, not narration.

## Checklist

- [ ] Working tree, branch, and PR state read before summarizing
- [ ] Every thread carries a state tag
- [ ] Capsule within five bullets, five problems, one next move
- [ ] Pending decisions each have a pick and a risk
- [ ] Trail entries append-only, each with openable evidence
