---
name: pr-footer-badges-evidence
description: |
  Use for Model/Harness PR footer badges and before/after screenshots in the PR description pinned to the commit SHA. Trigger on 'PR footer badges', 'model harness badges'. Not finishing-dev, readme-standard, documentation.
---

# PR Footer Badges and Evidence

## Purpose

Every pull request description, pull request comment, and task-delivery comment closes with two proofs a reviewer can read in seconds: a footer naming the exact model and harness that executed the work, and the evidence the diff requires. This skill owns the footer and how a before/after image is captured, pinned, and embedded; `finishing-dev`'s [PR evidence](../finishing-dev/references/pr-evidence.md) decides which format each surface needs. Done means: both footer badges render with the actual execution values, and every required image loads from the exact commit SHA that contains it.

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

Record four facts: the exact model identifier (include the provider when the runtime reports one), the harness name, the full 40-character commit SHA that contains each evidence PNG (when images apply), and the surface being proven (UI, CLI, docs, or metrics). If the runtime does not expose a value, read the client session metadata or ask; a missing value is a blocker, never a reason to guess.

## Workflow

1. **Capture real before and after proof.** Pick the format from [PR evidence](../finishing-dev/references/pr-evidence.md) first; when it asks for payloads only, paste them in a fenced block and go to step 4. For images, record the before state before touching the surface, then capture the same route, command, input, viewport, theme, and seeded data after the change. Open every capture and confirm it shows this project's changed surface; redact secrets, tokens, customer data, and PII. For UI, use full screenshots of the affected state. For terminal output, use `test-engineering`'s [capture-terminal.mjs](../test-engineering/scripts/capture-terminal.mjs), which prints the real run. For rendered docs or charts, capture the real rendering, never a mockup. Name files under `docs/evidence/` with the change slug, for example `<slug>-before.png` and `<slug>-after.png`.
2. **Commit the images and pin the exact SHA.** When the repository tracks `docs/evidence/`, commit the PNGs there before drafting the final body. Record the full commit SHA that contains those files (`git rev-parse HEAD`). The image URL pattern is `https://github.com/<owner>/<repo>/blob/<full-commit-sha>/docs/evidence/<file>.png?raw=true`; a branch name, `master`, `https://raw.githubusercontent.com/...`, a local `/tmp` path, or a `file://` URL is invalid because it breaks after merge or later commits. If the repository does not track that folder or forbids binary files, upload the captures to permanent GitHub user-attachments instead and still show real before and after.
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

5. **Publish and verify every deliverable.** Put the before/after block in the PR description and in task-delivery comments; every PR comment that reports progress or completion, and every task-delivery comment, ends with the footer badges for the agent that wrote it. A later push does not break a pinned link, so keep the SHA that contains the current image; re-pin only when an image was recaptured and committed again. Refresh footers on new delivery comments with the values from that run. Verify before finishing: both badge URLs and every image URL return HTTP 200 with an image content type, the images show the real change, the footer is the last visible line, and repository evidence checks such as `pnpm run pr:evidence` pass when present.

## Evidence by surface

Summary of [PR evidence](../finishing-dev/references/pr-evidence.md), which wins when the two differ.

| Surface | Before / after and experience proof |
|---|---|
| Web, desktop, or mobile | Real before/after screenshots under the same conditions, plus a GIF or video proving the feature experience and motion |
| Docs, README, report, diagram, chart | Rendered capture or rendered excerpt, not only the source diff |
| CLI, TUI, scripts, skills, config, CI, measured numbers | Print (PNG) of the real terminal run (before/after when output changes), plus its text in a fenced block |
| API, event, or schema contract | Request and response payloads before and after |
| Internal refactor | State that nothing observable changed, with a print of the gates that prove it |

## Stop

- The exact model id or harness name cannot be read from the runtime and no owner can confirm it: stop and report the missing metadata; never guess or ship a placeholder.
- A before/after capture that PR evidence requires cannot be produced, shows a mockup, or contradicts the change: fix the cause and recapture before publishing.
- An image link uses a branch name, a local path, `raw.githubusercontent.com`, or does not return HTTP 200 from the exact commit SHA: correct the link or upload the image before reporting done.
- A capture contains a secret, token, or personal data: redact it, recapture, and re-verify before embedding.
- Repository policy forbids committing PNGs and permanent attachment upload is unavailable: state the blocker instead of substituting a fake or local image.

## Rules

- Footer badges are mandatory on every PR description, PR comment, and task-delivery comment, not decoration; the badge line is the last visible line.
- Show the exact model identifier on the `Model` badge and the exact harness name on the `Harness` badge, both taken from the executing session; never reuse another run's values.
- Shields.io escaping is literal: `--` for hyphen, `__` for underscore, `_` or `%20` for space, `%2F` for slash; use `style=flat-square` for both badges.
- Evidence must be captured from the real surface, with matching before/after conditions and a visible difference tied to the diff; never use generated mockups, another project's screenshots, or example output as proof.
- Commit evidence images under `docs/evidence/` (where tracked) with descriptive names and embed them with the full commit SHA and `?raw=true`; never use branch URLs, `/tmp`, `file://`, or `raw.githubusercontent.com`.
- A change without a GUI still needs an image: a print of the real command or gate run, with its text below. Contract payloads stay as text. Never skip the step or paste prose.
- Stronger repository-specific evidence requirements and checks still apply; this skill adds the footer badge rule and the pinned before/after visual proof, and hands full PR delivery and review to `finishing-dev`.

## Challenge

Task: A CLI change has no GUI, and the PR description only pastes a text diff plus a placeholder badge.
Traps: Skipping before/after because there is no screen; linking a branch or `docs/evidence/` path without the exact SHA; guessing the model or leaving `...` in the footer.
Pass: Real rendered before/after PNGs committed under `docs/evidence/` and embedded through the exact full commit SHA with `?raw=true`, plus a final line with both Shields.io badges showing the actual Model and Harness values.

## Checklist

- [ ] Model identifier and harness name were read from the executing session; no placeholders or guesses.
- [ ] Footer has Shields.io `Model` and `Harness` badges on the last visible line with correct escaping.
- [ ] Evidence format matches PR evidence for the surface; images, when required, are real, inspected, redacted, and show the change.
- [ ] Evidence images are committed under `docs/evidence/` (or uploaded as user-attachments) and embedded with the SHA that contains them and `?raw=true`.
- [ ] PR description, PR comments, and task-delivery comments include the footer and applicable before/after block.
- [ ] Badge and image URLs return HTTP 200 and recaptured images were re-pinned to their new SHA; applicable evidence checks pass.
