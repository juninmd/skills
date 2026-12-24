# Publish Route, Labels, and Draft-First

Open at step 6 (Publish) when the write route is gated, the repository auto-merges, or the owner has standing PR labels. The candidate and its evidence do not change; only how the PR reaches the host.

## Labels at Creation

- Apply the owner's standing labels when the PR is created — in this catalog's home repositories, `mika` and `muse` — plus one topical label for the change (for example, `bug`, `enhancement`, or `documentation`).
- If a standing label does not exist in that repository, create it first; a missing label is a setup step, not a reason to publish unlabeled.
- Read the PR back after creation and verify the labels and draft state actually landed. A creation call that succeeded can still have dropped a label the host rejected.

## Draft-First Under Auto-Merge

- In a repository with central auto-merge (a bot that merges green PRs, including when checks never start for billing reasons), a PR that must wait for human review is opened as a draft, and its protective label (for example, `do-not-merge`) is applied while it is still a draft.
- Only then mark it ready, and only when review is no longer required. Opening ready and labeling afterwards races the bot: the merge can happen between the two calls, before the reviewer ever sees it.
- The same order applies to a protective step that needs its own approval: if that approval can expire, the draft state is the protection that cannot expire.

## When Approval Cards Keep Expiring

- Connector or API writes may be gated by a per-action approval card. The owner's blanket authorization in text does not satisfy the card; only tapping it does, and an expired card means the write never ran.
- After the first repeated expiry, switch the write route instead of retrying the same gated call: use the logged-in browser (or another authorized route) for the branch, PR, labels, and merge. State the switch once, briefly; do not re-ask permission the owner already granted.
- Design the route to need as few gated calls as possible: one creation call carrying title, body, labels, and draft state beats four separate mutations.
- Whatever route published it, verify the result on the host (PR number, head SHA, labels, draft state) before reporting it as published.

## Never Merge Red to Clear a Queue

- Failing checks block readiness and merge, even under a standing authorization to merge green work. Report the failing check by name; a structural outage (checks that never start) is reported as unverified, not green.
- If the repository's auto-merge would merge despite a red or missing check, the protective label stays on until a human decides.

## Checklist

- [ ] Standing labels (`mika`, `muse`) plus one topical label applied at creation and read back
- [ ] Review-first PR opened as draft, protective label applied before ready
- [ ] Expired approval cards answered with a route switch, not repeated retries
- [ ] Published state verified on the host: number, head SHA, labels, draft state
- [ ] No merge with failing or unverified checks
