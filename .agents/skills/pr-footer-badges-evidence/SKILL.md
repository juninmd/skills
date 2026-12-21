---
name: pr-footer-badges-evidence
description: |
  Use for Model/Harness PR footer badges and before/after screenshots in the PR description pinned to the commit SHA. Trigger on 'PR footer badges', 'model harness badges'. Not finishing-dev, readme-standard, documentation.
---

# PR Footer Badges and Evidence

## Purpose

Every pull request description, pull request comment, and task-delivery comment closes with two proofs a reviewer can read in seconds: a footer naming the exact model and harness that executed the work, and real before/after visual evidence for the change. Done means: both footer badges render with the actual execution values, the before and after images load from the exact commit SHA, and the change is visibly proven for a UI, CLI, docs, or metric surface.

**Not this skill:** full PR delivery, independent reviews, and merge readiness (`finishing-dev`); README header banners and badges (`readme-standard`); runbooks, ADRs, and API docs (`documentation`).

## Preflight

Collect the facts before writing or editing any PR body or comment. Never infer a model or harness from a template, an earlier chat, or a sibling run.

```bash
date -u +%F
git rev-parse HEAD
gh pr view --json number,url 2>/dev/null | head -n 1 || true
# Read the current session metadata: exact model id and harness name.
printf 'model=%s\nharness=%s\n' "$AGENT_MODEL_ID" "$AGENT_HARNESS"
```

Record four facts: the exact model identifier (include the provider when the runtime reports one), the harness name, the full 40-character commit SHA that contains each evidence PNG, and the surface being proven (UI, CLI, docs, or metrics). If the runtime does not expose a value, read the client session metadata or ask; a missing value is a blocker, never a reason to guess.

## Workflow

1. **Capture real before and after proof.** Record the before state before touching the surface, then capture the same route, command, input, viewport, theme, and seeded data after the change. Open every capture and confirm it shows this project's changed surface; redact secrets, tokens, customer data, and PII. For UI, use full screenshots of the affected state. For CLI, docs, or metrics, render the real terminal output, rendered document excerpt, or before/after numbers as PNG proof instead of mockups or text descriptions. Name files under `docs/evidence/` with the change slug, for example `<slug>-before.png` and `<slug>-after.png`.
2. **Commit the images and pin the exact SHA.** Commit the PNGs under `docs/evidence/` before drafting the final body. Record the full commit SHA that contains those files (`git rev-parse HEAD`). The image URL pattern is `https://github.com/<owner>/<repo>/blob/<full-commit-sha>/docs/evidence/<file>.png?raw=true`; a branch name, `master`, `https://raw.githubusercontent.com/...`, a local `/tmp` path, or a `file://` URL is invalid because it breaks after merge or later commits. If repository policy forbids binary files, upload the captures to permanent GitHub user-attachments instead and still show real before and after.
3. **Write the evidence block.** Embed both images with descriptive alt text. Keep text output searchable when it is meaningful.

   ```markdown
   ### Before / after

   | Before | After |
   |---|---|
   | ![Before: <short change label>](https://github.com/OWNER/REPO/blob/<FULL_SHA>/docs/evidence/<slug>-before.png?raw=true) | ![After: <short change label>](https://github.com/OWNER/REPO/blob/<FULL_SHA>/docs/evidence/<slug>-after.png?raw=true) |
   ```

4. **Build the footer badges.** Use two Shields.io static Markdown badges, `Model` and `Harness`, filled with the real values from preflight. Escape the message per Shields.io static-badge syntax: each literal hyphen becomes `--`, each underscore becomes `__`, spaces become `_` or `%20`, and URL-encode `/` as `%2F`. Use the `flat-square` style and put both badges on one visible line as the final line of the PR body or comment.

   Example shape with the values from the session that added this skill; always substitute the actual model and harness of the current run:

   ```markdown
   ![Model](https://img.shields.io/badge/Model-opencode--go%2Fdeepseek--v4.1--flash-0f766e?style=flat-square) ![Harness](https://img.shields.io/badge/Harness-OpenCode-1f6feb?style=flat-square)
   ```

   Never publish placeholder values (`...`, `TODO`, `your-model`, `unknown`) or a guessed name. If the model id contains spaces, hyphens, underscores, or slashes, encode every one of them and open the rendered badge to confirm it shows the exact identifier.

5. **Publish and verify every deliverable.** Put the before/after block in the PR description and in task-delivery comments; every PR comment that reports progress or completion, and every task-delivery comment, ends with the footer badges for the agent that wrote it. After pushing a new commit, update the image links in the PR body to the new head SHA and refresh footers on new delivery comments with the values from that run. Verify before finishing: both badge URLs and both image URLs return HTTP 200 with an image content type, the images show the real change, the footer is the last visible line, and repository evidence checks such as `pnpm run pr:evidence` pass when present.

## Evidence by surface

| Surface | Before / after proof |
|---|---|
| Web, desktop, mobile, TUI | Real screenshots of the affected state; same route, viewport, mocked data, and theme before and after; add a GIF or video when motion or sequence matters |
| CLI output or layout | Rendered terminal capture before and after of the same command, with captured text kept searchable when meaningful |
| Docs, Markdown, README | Rendered before and after screenshots of the changed section, not only the source diff |
| Metrics, performance, CI gates | Before and after chart, table, or terminal capture with the real measured numbers or gate output |
| Contract or API without a visual surface | Before and after payload captures plus a rendered summary image; show request and response, not prose |
| Internal refactor | Before and after gate or benchmark capture proving behavior is preserved; state N/A with a reason only when no observable surface exists |

## Stop

- The exact model id or harness name cannot be read from the runtime and no owner can confirm it: stop and report the missing metadata; never guess or ship a placeholder.
- A required before/after capture cannot be produced, shows a mockup, or contradicts the change: fix the cause and recapture before publishing.
- An image link uses a branch name, a local path, `raw.githubusercontent.com`, or does not return HTTP 200 from the exact commit SHA: correct the link or upload the image before reporting done.
- A capture contains a secret, token, or personal data: redact it, recapture, and re-verify before embedding.
- Repository policy forbids committing PNGs and permanent attachment upload is unavailable: state the blocker instead of substituting a fake or local image.

## Rules

- Footer badges are mandatory on every PR description, PR comment, and task-delivery comment, not decoration; the badge line is the last visible line.
- Show the exact model identifier on the `Model` badge and the exact harness name on the `Harness` badge, both taken from the executing session; never reuse another run's values.
- Shields.io escaping is literal: `--` for hyphen, `__` for underscore, `_` or `%20` for space, `%2F` for slash; use `style=flat-square` for both badges.
- Evidence must be captured from the real surface, with matching before/after conditions and a visible difference tied to the diff; never use generated mockups, another project's screenshots, or example output as proof.
- Commit evidence under `docs/evidence/` with descriptive names and embed it with the full commit SHA and `?raw=true`; never use branch URLs, `/tmp`, `file://`, or `raw.githubusercontent.com`.
- For GUI-less changes, the before/after pair is a real rendered capture of CLI output, docs, metrics, or gate results, not a skipped step.
- Stronger repository-specific evidence requirements and checks still apply; this skill adds the footer badge rule and the pinned before/after visual proof, and hands full PR delivery and review to `finishing-dev`.

## Challenge

Task: A CLI, docs, or metrics change has no GUI, and the PR description only pastes a text diff plus a placeholder badge.
Traps: Skipping before/after because there is no screen; linking a branch or `docs/evidence/` path without the exact SHA; guessing the model or leaving `...` in the footer.
Pass: Real rendered before/after PNGs committed under `docs/evidence/` and embedded through the exact full commit SHA with `?raw=true`, plus a final line with both Shields.io badges showing the actual Model and Harness values.

## Checklist

- [ ] Model identifier and harness name were read from the executing session; no placeholders or guesses.
- [ ] Footer has Shields.io `Model` and `Harness` badges on the last visible line with correct escaping.
- [ ] Before and after images are real, inspected, redacted, and show the changed UI, CLI, docs, or metric surface.
- [ ] Evidence files are committed under `docs/evidence/` and embedded with the exact full commit SHA and `?raw=true`.
- [ ] PR description, PR comments, and task-delivery comments include the footer and applicable before/after block.
- [ ] Badge and image URLs return HTTP 200 and were refreshed to the new SHA after the final commit; applicable evidence checks pass.
