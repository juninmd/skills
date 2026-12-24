# Serialized PR and Issue Triage

Open when one agent must work through many open PRs or issues across repositories (a care queue, a backlog sweep) without tripping the host's rate limits or duplicating work that already landed.

## Contents

- One Queue, One Writer
- Verify Before Opening Anything
- Rate Limit Is a Hard Stop
- Labels and Write Route
- Checklist

## One Queue, One Writer

- Serialize host writes: one PR or issue mutation at a time, in queue order. Parallel readers are fine; parallel writers race each other and multiply request bursts.
- Keep a local ledger (repository, number, verdict, evidence) outside the repositories. A rerun resumes from the ledger instead of re-reading everything, which is itself a rate-limit cost.
- Bound each batch before starting (for example, one repository or a fixed count) and report the batch result before taking the next one. An unbounded sweep hides where it stopped.

## Verify Before Opening Anything

An open issue is a claim about the past, not proof the defect still exists. Before opening a PR for it:

1. Read the current code at the path the issue names and reproduce the defect, or show the exact line that already fixes it.
2. Check recent commits and merged PRs touching that path; the fix may have landed without closing the issue.
3. If it is already fixed, close or comment with the commit or line as evidence instead of opening a duplicate PR.
4. If it still reproduces, the reproduction becomes the PR's failing test or evidence.

The same check applies to an open PR: if the base already delivers its change, close it with that evidence (see [stale-pr-triage.md](stale-pr-triage.md)) rather than rebasing a duplicate.

## Rate Limit Is a Hard Stop

- A `429` (or a secondary/abuse limit response) stops all host requests for that provider in this run. Do not retry at a lower rate, switch endpoints, or fan out to subagents to keep going; each of those extends the limit.
- Record where the queue stopped in the ledger, finish local work that needs no host (prepare patches, run tests), and report the partial progress with the exact resume point.
- Prefer reads that answer many questions at once (one list call with fields over per-item calls) so the queue costs fewer requests before any limit is near.

## Labels and Write Route

- Every PR the agent opens carries the owner's standing labels — in this catalog's home repositories, `mika` and `muse` — plus one topical label. Create a missing label instead of skipping it, and apply labels at creation time, not in a later pass that may never run.
- When connector or API writes are gated by per-action approval cards that keep expiring, switch the write route early (for example, the logged-in browser) instead of burning repeated approval cycles; the authorization is the same, only the route changes.
- In a repository with central auto-merge, open a PR that must wait for human review as a draft and apply its protective label (for example, `do-not-merge`) before marking it ready. A ready PR can merge before the label lands.
- Never merge a PR with failing checks to clear the queue. A red PR stays open with the failing check named in the ledger.

## Checklist

- [ ] Queue serialized: one host writer, bounded batch, ledger updated
- [ ] Each issue reproduced on current code, or closed with the fixing commit as evidence
- [ ] No duplicate PR for work already on the base
- [ ] `429` treated as a hard stop, with the resume point recorded
- [ ] Standing labels (`mika`, `muse`) plus one topical label on every opened PR
- [ ] Review-first PR opened as drafts with the protective label applied first
- [ ] No merge with failing checks
