# Stale PR Triage

Open when an open PR has aged against a moving base and someone must decide whether it is still worth landing.

## Contents

- Read the PR as a Claim
- What Moved
- Disposition
- Prove the Rebase
- Push Safely
- Checklist

## Read the PR as a Claim

State in one sentence what the PR promised and what observable behavior proves it. If the description and the diff disagree, the diff is the claim.

## What Moved

```bash
git fetch origin
git log --oneline <pr-base>..origin/<base> -- <paths-the-pr-touches>
git diff --stat origin/<base>...<pr-branch>
```

Look for: the same problem solved upstream, the touched code moved or deleted, a contract the PR relies on changed, and new tests or lint rules the PR would now violate.

## Disposition

| Verdict | When |
|---|---|
| Modernize | The intent still holds and the conflicts are mechanical |
| Rework | The intent holds but the approach no longer fits the code |
| Close | Upstream already delivers it, or the premise is gone |

Write the reason as a fact someone can check (a commit SHA, a deleted path), not as a feeling about age.

## Prove the Rebase

Rebase onto the current base, then compare the old and new series so intent is shown to survive:

```bash
git range-diff <old-base>..<old-tip> origin/<base>..<new-tip>
```

Every hunk that changed between the two series must be explained by a base change. An unexplained hunk is a lost or invented edit. Run the affected tests afterward.

## Push Safely

Push with a lease pinned to the tip you inspected, so a collaborator's later push is never overwritten:

```bash
git push --force-with-lease=<branch>:<inspected-sha> origin <branch>
```

Only on a branch you own, and only with authorization to rewrite it.

## Checklist

- [ ] Claim stated in one sentence
- [ ] Upstream movement listed with SHAs
- [ ] Verdict and its reason recorded
- [ ] Range comparison shows no unexplained hunk
- [ ] Lease pinned to the inspected SHA
