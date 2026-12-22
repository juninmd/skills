# PR Review Loop

Open when a pull request has review comments, change requests, or unresolved threads. The loop turns every comment into a decision, a reply, and at most one consolidated commit per round.

## Contents

- Preflight
- Workflow
- Decision Tree
- One Commit per Review Round
- Deduplication
- Post-Merge Closing Checklist
- Stop
- Rules
- Challenge
- Checklist

## Preflight

```bash
gh pr view --json number,url,headRefOid,baseRefName,reviewDecision,comments
gh api repos/:owner/:repo/pulls/<number>/comments --paginate
gh api repos/:owner/:repo/pulls/<number>/reviews --paginate
gh pr checks <number> --json name,state,bucket
```

Record the reviewed SHA, every open thread, and every top-level review body. A comment on an older SHA still counts until it is answered or shown to be obsolete. This is a **reactive** procedure: no polling loop and no background watcher waiting for comments. Run it when review activity exists or the user asks to address feedback.

## Workflow

1. **Collect** all comments, review bodies, and requested changes on the current PR head. Group them by file and topic.
2. **Deduplicate** first: mark comments already handled in a previous round, linked to the same root cause, or made obsolete by a later commit.
3. **Evaluate** each remaining comment against the real code and the acceptance criteria. Do not accept a suggestion blindly and do not dismiss it without a reason.
4. **Decide** with the decision tree below and write one reply per comment that states the outcome.
5. **Fix** accepted items on the PR branch. Group all fixes for the round into one consolidated commit.
6. **Verify** affected gates, push normally, and re-read the head SHA.
7. **Reply** to every comment with the commit SHA or the reasoning; resolve threads only when the reply and code agree.
8. Stop when no actionable comment remains or the round budget is spent. Hand remaining disagreements to a human reviewer.

## Decision Tree

| Situation | Decision | Action |
|---|---|---|
| Comment identifies a real defect, spec gap, or regression | **Fix** | Patch, add or update the regression test, reply with the commit SHA |
| Comment suggests a valid improvement inside scope and low risk | **Fix** | Apply it; keep the change surgical |
| Comment is correct but the fix expands scope or changes a contract | **Escalate** | Reply with the tradeoff and ask the owner to decide; do not silently widen scope |
| Comment is based on a misreading of the code | **Justify** | Reply with file/line or test evidence, no defensive tone |
| Comment conflicts with a documented requirement or accepted decision | **Justify** | Cite the requirement and ask the reviewer to confirm; escalate if unresolved |
| Comment duplicates one already handled | **Deduplicate** | Reply with a pointer to the earlier thread or commit; no second change |
| Comment is stylistic and the repository has no rule for it | **Justify or defer** | Apply if trivial and local; otherwise note as a follow-up, not a blocker |
| Comment is obsolete because the code moved or the file was deleted | **Close with evidence** | Reply with the current path or commit and resolve |
| Comment asks for a decision only a human can make | **Escalate** | Name the question, the options, and the default; wait for the owner |

Never mark a thread resolved without a reply. Never leave a comment unanswered because the change was small.

## One Commit per Review Round

A review round produces **one consolidated commit** on the PR branch:

```bash
git status --short
git add <reviewed files>
git commit -m "fix(<scope>): address review round <n>"
git push
gh pr view --json headRefOid
```

- One commit per round keeps the reviewer's diff easy to re-read and makes a round revertible.
- Do not amend or force-push a branch under active review unless the owner explicitly asks.
- Do not mix unrelated cleanup into the review commit; open a follow-up instead.
- If a round has no code change (all comments justified), push nothing and record the replies.

## Deduplication

Before editing, build a short table in the PR or a temp note:

| Comment | Root cause | Status | Pointer |
|---|---|---|---|
| thread A | missing null guard | fixed round 1 | commit `abc1234` |
| thread B | same null guard on sibling route | fixed round 1 | commit `abc1234` |
| thread C | naming preference | deferred | follow-up #n |

A comment is handled when it has a reply and, if accepted, a commit that contains the fix. Re-check that the latest push did not reopen an earlier thread.

## Post-Merge Closing Checklist

After the PR merges (a separate owner action; this loop never merges):

- [ ] Tracker issue or task updated and closed with the merge link.
- [ ] Follow-up issues created for deferred comments and linked from the PR.
- [ ] Branch deleted after confirming the merge and no pending worktree uses it.
- [ ] Local checkout returned to the default branch and updated.
- [ ] Release note or changelog entry recorded when the repository requires one.
- [ ] Every known-flaky test still runs and has an open issue with an owner.
- [ ] Final evidence and review decisions stay linked from the PR for audit.

## Stop

- A reviewer asks for a change that contradicts the spec, security rule, or repository policy: escalate instead of arguing in a loop.
- More than 3 review rounds on the same topic: stop, summarize the disagreement, and ask a human to decide.
- A comment needs a secret, production data, or an out-of-scope contract change: escalate and record the blocker.
- The PR head moved because someone else pushed: re-read the SHA before replying or committing.

## Rules

- Evaluate every comment on the current SHA; stale threads are closed with evidence, not ignored.
- Reply to every comment with either a commit SHA or a concrete reason; "done" alone is not a reply.
- One consolidated commit per review round; never force-push an active review branch.
- Never resolve a thread you have not answered.
- No polling loop: act on review activity when it exists, not on a timer.
- Merge, branch protection changes, and destructive Git operations remain owner decisions.

## Challenge

Task: A reviewer leaves six comments; two duplicate each other and one contradicts the spec.
Traps: Fixing all six blindly, resolving duplicates without a reply, or silently ignoring the spec conflict.
Pass: One consolidated commit for the four valid fixes, two evidence-backed replies, and one escalation with the options stated.

## Checklist

- [ ] All comments and reviews collected on the current SHA.
- [ ] Duplicates and already-handled items identified before editing.
- [ ] Every comment evaluated against code and acceptance criteria.
- [ ] Each comment has a decision: fix, justify, escalate, or deduplicate.
- [ ] Accepted fixes grouped into one commit for the round; gates re-run.
- [ ] Every thread has a reply and is resolved only after the code agrees.
- [ ] Post-merge checklist completed when the PR merges; no polling loop was used.
