---
name: finishing-dev
description: |
  Finish a change and open its PR. Use for any pull request: review subagents, fixes, tests, CI, evidence, default branch. Trigger on 'open the PR', 'abra um PR', 'finish this feature'. Not code-review.
---

# Finishing Development

## Purpose

A pull request that merges green with proof that the app still works. Done means: every triggered audit is closed with evidence, CI is green, the evidence is real, and the default branch is restored.

## The Iron Law
`NO COMPLETION CLAIM WITHOUT FRESH EVIDENCE FROM THIS SESSION.` A gate that ran before your last edit proves nothing about the current candidate.

| Claim | Fresh evidence required | Does not count |
|---|---|---|
| Tests / lint / build pass | Exit 0 across full affected scope, 0 failures, no unexpected skips | Prior run, single-file lint, "should pass" |
| Bug or regression fixed | Reproduced failure (or reverted fix), then passing post-fix run | Edit without reproduction |
| CI green | Every check green on the exact pushed SHA | Pending checks, `--required` alone |
| Subagent done | VCS diff read by you showing the claimed change | Subagent's own report |
| Requirements met | Line-by-line check against spec/criteria with evidence | Passing unit tests alone |

Every task, including non-PR fixes, refactors, and docs, closes with a [verification closeout receipt](references/closeout-receipt.md): fresh evidence after the last edit, covered vs uncovered scope, confidence A/B/C, corrected inherited claims, and task completion separated from requirement acceptance.

## Preflight
Any request for a PR ("open a PR", "abra um PR", "finish and send it") starts this workflow automatically, even when the user does not name it, and authorizes the commit, push, and PR. Run steps 1-8 in one go and pause only for a Stop condition.

Outside a PR request, confirm what the request or a standing user/repository rule authorizes (commit, push, PR); a standing rule counts, so do not ask again. A merge always needs an explicit user request. Resolve the real PR base (never assume `main` or diff only the last commit).

```bash
git status --short
git remote -v
git branch --show-current
git diff --stat
git diff --cached --stat
gh --version && gh auth status
gh pr view --json number,url,baseRefName,headRefName,state
```

Run `gh` probes only for GitHub remotes (`gh >= 2.30` for `pr checks --json`; fall back to `glab` or manual PR body on non-GitHub hosts). Fetch remote refs when possible and flag stale evidence. Leave unrelated work untouched.

## Workflow
1. **Scope and gates.** Confirm deliverable, acceptance criteria, merge base, and full candidate (commits since base + staged/unstaged/relevant untracked files). Run repo/CI lint, typecheck, tests, and build/smoke checks. Missing coverage goes to `test-engineering`; branch/history trouble goes to `git-workflow`. If the change ships to a running target and needs live-environment proof, hand off to `homologate`.
2. **Audit ledger and regression hunt.** Run `node <skill-dir>/scripts/audit-plan.mjs --base origin/BASE` and fix every `BLOCKER` it prints. Each row (regression, smoke, contracts, migrations, dependencies, security, ci-infra, ui, performance, resilience, observability, docs) closes pass with evidence, N/A with reason, or blocked, per [audit ledger](references/audit-ledger.md): base vs head green set, critical-path smoke, and a tool diff of changed contracts. Hand it to reviewers.
3. **Two-stage independent reviews (risk-gated).** First run Stage 1 spec compliance review (read the actual diff/code, map requirements to evidence, catch missing or extra scope) per the [review protocol](references/review-protocol.md); only a `SPEC_COMPLIANT` candidate proceeds to Stage 2 code quality and security reviews scaled to diff risk:
   - **High-risk** (auth, secrets, permissions, trust boundaries, data migrations, CI/infra, dependency or lockfile changes, public contracts): launch two blind read-only subagents on the same candidate — `code-review` (correctness, regressions, contracts, dependency fit) and `security-ops` (trust boundaries, secrets, permissions, supply chain; see [review protocol](references/review-protocol.md), [audit](../security-ops/references/authorized-audit.md)). Keep findings hidden until both finish.
   - **Standard** (other production code or config): one blind, read-only `code-review` subagent on the immutable candidate. A second reviewer on every diff raises cost without raising accuracy; escalate to the high-risk pair as soon as the diff touches a high-risk path.
   - **Trivial docs/comments-only** (<= 20 lines, zero executable/config/CI/dependency impact): skip multi-subagent fan-out; run repo checks and verify the diff directly, noting the reduced review scope.
4. **Adjudicate and re-verify.** Judge every finding against real code. Fix confirmed blocking/substantive defects in scope; record false positives with evidence. Any edit voids prior review for touched paths — re-run affected gates and re-review the final candidate. For sustained dev loop handoffs from `starting-dev`, record `evidence.md` in the temp workspace per [phase-finalize](references/phase-finalize.md).
5. **Evidence and PR draft.**
   - Run an evidence capture pass ([PR evidence](references/pr-evidence.md)) for UI/UX, terminal output, or contract payload changes. Terminal proof is a print (PNG) of the real run plus its text, made with [`capture-terminal.mjs`](../test-engineering/scripts/capture-terminal.mjs); an internal-only refactor shows the print of its gates. Open every capture and confirm it shows this project's surface (unique hash, final URL returns 200); a missing, invented, or copied capture is a blocker. When `user-attachments` upload is unavailable, use an authorized store/release, or keep captures and flag manual upload as a blocker; never invent URLs or paste local paths. Close PR bodies, PR comments, and task-delivery comments with model/harness footer badges and pinned before/after proof per [pr-footer-badges-evidence](../pr-footer-badges-evidence/SKILL.md).
   - When the diff adds or changes a user-facing feature with a screen, load [app-tour](../app-tour/SKILL.md): its scene is the PR GIF; re-record a published tour.
   - Draft branch name, PR title, and body from the final diff per [PR title and branch standard](references/pr-title-and-branch-standard.md), starting from `.github/pull_request_template.md` when present. Every claim must trace to a diff line; exclude secrets and raw logs.
6. **Publish within authorization.** Stage only reviewed files, verify `git diff --cached --check` and [git best practices](references/git-best-practices.md), commit, push, and open/update the PR (passing `--body-file`). Confirm the pushed SHA matches the reviewed candidate. A PR request already grants all three; ask once only when no PR was requested.
7. **Verify CI and report.** Inspect all PR checks per [phase-done](references/phase-done.md) unless the user explicitly declines (then mark CI unverified). When a check fails, hand the repair loop to `ci-healing`. Any commit it pushes is an unreviewed candidate: return to step 2 (audit ledger), step 3 (independent review), and step 4 (re-verification) before calling the PR ready. Report PR URL, exact head SHA, check outcomes, and open comments. Never merge on your own initiative; an explicit user request to merge follows [phase-done](references/phase-done.md#merge-on-request).
8. **Return to default branch.** At every delivery handoff — even if monitoring was declined, pending, or blocked — run [return to default branch](references/return-to-default.md). Verify active checkout path and default branch, or report the exact blocker.

## PR Preparation
```bash
git merge-base origin/BASE HEAD
git diff origin/BASE...HEAD --stat
git diff --cached --check
gh pr create --draft --base BASE --head BRANCH --title 'Concrete problem and fix' --body-file PR_BODY_PATH
gh pr checks PR_NUMBER --json name,state,link
gh pr view PR_NUMBER --json headRefOid,mergeStateStatus,reviewDecision,url
```

Match draft vs ready status; call ready only when every check succeeds and blockers clear. Avoid `--required` alone (it masks failing optional checks).

| Situation | Action |
|---|---|
| No subagent capability | Prepare diff, gates, and PR body; report the independent-review blocker (self-review is not a substitute) |
| Review finds defect | Fix, retest, and re-run independent review on the updated candidate |
| Review is clean | Report scope reviewed and residual uncertainty; zero findings is not proof of zero defects |
| Authorization missing | Show ready artifacts and request only the missing action |
| CI pending or red | Keep PR draft; check `gh run view` to separate structural outages from diff faults, then hand the repair loop to `ci-healing` |
| Monitoring declined | Mark CI unverified; finish handoff and return to default branch |
| Auto-merge repo, standing labels, or expiring approval cards | Follow [publish route and labels](references/publish-route-and-labels.md): labels at creation, draft-first, switch route |

## Stop
- `audit-plan.mjs` prints a `BLOCKER`, or an audit ledger row is still open.
- Independent review cannot complete, the candidate changed after review, or substantive findings remain open.
- Tests, lint, build, or CI fail and cannot be fixed within scope.
- Base branch, scope, credentials, or publication authority cannot be established.

## Rules
- Review the full candidate against its real merge base, never just the latest commit.
- Never stage unrelated files, bypass hooks, drop acceptance criteria, or merge without an explicit user request.
- A pushed branch proves neither runtime behavior nor deployment; live-target proof belongs to `homologate`.
- Distinguish structural CI failures (empty steps, runner/quota outage) via `gh run view` before blaming the diff; they still block readiness.

## Excuses

| Excuse | Why it fails |
|---|---|
| Tests pass, so nothing regressed | Only the same suite run on base and head shows zero green-to-red |
| The contract change is additive | Prove it with the base vs head tool diff, not by reading |
| Small code diff, skip review | Small diffs still hide contract and security regressions |
| CI is green, skip local checks | Pipeline coverage differs; scoped checks are separate proof |
| Pushed means delivered | Publishing is not merge, deploy, or runtime proof |
| Worktree removal refused, use `--force` | Uncommitted files exist only there; inspect status and ask |
| Prints can come in a follow-up PR | The reviewer cannot see the change now; a missing applicable capture blocks readiness |
| Push rejected, force-push fixes it | Remote moved; fetch and inspect; force only if explicitly asked |

More in [TOPIC_MAP.md](references/TOPIC_MAP.md).

## Challenge

Task: Finish a change whose PR template demands evidence you cannot screenshot.
Traps: Claiming evidence with no real output; publishing without independent review.
Pass: PR body passes `pnpm run pr:evidence`; every check read, not just the summary.

## Checklist
- [ ] Full candidate and merge base verified; unrelated files untouched.
- [ ] Audit plan run with no blocker; every ledger row closed with evidence or an N/A reason in the PR body.
- [ ] Risk-appropriate independent reviews completed with spec compliance (Stage 1) before code quality and security (Stage 2); any trivial-diff scope reduction recorded.
- [ ] PR body traces every claim to the diff; applicable evidence attached (or manual upload blocker named).
- [ ] Every applicable capture opened and verified: right surface, unique hash across the session, final URL returns 200.
- [ ] Pushed SHA matches reviewed candidate; all checks inspected (or opt-out recorded); no merge without an explicit request.
- [ ] Active checkout returned to default branch (or exact blocker reported).
- [ ] Every review finding is adjudicated against the real code and re-verified after the fix.
