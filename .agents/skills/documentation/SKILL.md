---
name: documentation
description: |
  Author and verify docs, diagrams, and office files. Use for docs verification, runbooks, ADRs, guides, Mermaid, ASCII figures for PRs, code snippet images, PDF/DOCX, OpenAPI. Trigger on 'document this', 'write a runbook', 'draw a diagram', 'generate a PDF', 'are these docs still true'. Not readme-standard, starting-dev, finishing-dev, agent-engineering, git-workflow.
---

# Documentation

## Purpose

A document a stranger can follow without asking. Done means: every command ran on a clean checkout and every link resolves.

**Not this skill:** project README structure, header, and screenshots (`readme-standard`), PR descriptions (`finishing-dev`), repo `AGENTS.md` and onboarding context (`starting-dev`), agent system prompts or runtimes (`agent-engineering`), or changelogs (`git-workflow`).

## Preflight
```bash
rg --files -g '*.md' -g '!node_modules' docs/ adr/ doc/adr/ 2>/dev/null | head -30
lychee --offline docs/ 2>/dev/null || echo "lychee not installed; verify local links manually"
```

## Workflow
1. Name the reader and the single question the document answers. One document, one job — split instead of mixing tutorial, how-to, reference, and explanation on one page.
2. Pick the right artifact for the job (below) rather than dumping everything into one file.
3. Read the real code and installed versions before writing claims ([docs-verification.md](references/docs-verification.md)).
4. Verify every command and every link; make CI fail when generated docs drift.
5. Delete stale content instead of marking it outdated. A section labeled "may be out of date" is read as current by everyone in a hurry.
6. For long documents and decks, check for self-contradiction in numbers, dates, and names; quote each conflict with its location.

## Artifact by Job

| Reader's question | Artifact | Must contain |
|---|---|---|
| Why is it built this way? | ADR | context, decision, **alternatives rejected and why**, consequences, status |
| It is broken at 3am — what do I do? | Runbook | symptom and how it pages, verification, mitigation with exact commands, escalation threshold, rollback |
| How do I call this API? | Generated reference | derived from OpenAPI/types/`--help`, never hand-written |
| How do I do task X? | Guide in `docs/` | prerequisites, numbered steps, expected output, failure cases |
| Which option, what did the run find, what does this diff do? (read once) | Single-file HTML report | options side by side, SVG diagrams, collapsed detail, and a copy/export button when edits feed back |

## Anti-Drift
Documentation rots because nothing fails when it becomes false. Make something fail in CI:

```bash
# Fail the build when generated reference drifts from source
npm run docs:generate && git diff --exit-code docs/api/

# Offline link check in CI (pinned binary, never unpinned npx)
lychee --offline docs/
```

An untested code block is a claim, not a fact — and it is the first thing a new reader copies.

## Placement

| Document | Lives |
|---|---|
| Deeper guides | `docs/` |
| Module documentation | beside the module, so it moves and dies with the code |
| ADRs | one append-only numbered directory, never edited after acceptance — supersede instead |
| Runbooks | beside the service, linked from the alert that fires |

## Reference Routing
- Verify version-sensitive APIs against installed packages: [docs-verification.md](references/docs-verification.md)
- Doc tests, versioned docs, and OpenAPI drift: [docs-drift.md](references/docs-drift.md)
- Mermaid diagrams and rendered exports: [diagrams-as-code.md](references/diagrams-as-code.md)
- Plain-text ASCII/box-drawing figures: [ascii-figures.md](references/ascii-figures.md)
- Code snippet images for presentations: [code-snippet-images.md](references/code-snippet-images.md)
- Missing docs, release doc audit, and diagram bundles: [diataxis-coverage.md](references/diataxis-coverage.md)
- Programmatic PDF/DOCX/XLSX/PPTX generation: [document-generation.md](references/document-generation.md)
- Write and edit to the house prose standard (modes, sentences, punctuation, draft words to cut): [prose-standard.md](references/prose-standard.md)

See [Reference Map](references/TOPIC_MAP.md) for full summaries.

## Stop
- A new or changed command has not been checked on a clean checkout when its prerequisites permit. Verify it or state the prerequisite and limitation clearly.
- The document would claim behavior the code does not have — read the code, not the previous doc.
- The user did not ask for this artifact — do not create unrequested documentation files.

## Rules
- Hand off project READMEs to `readme-standard`, requirements clarification to `requirements-planning`, web research to `web-research`, UI components to `frontend-engineering`, changelogs to `git-workflow`, repo `AGENTS.md` to `starting-dev`, and agent system prompts to `agent-engineering`.
- Pin versions where drift is costly; ensure any Quick Start runs end to end with zero tribal knowledge.
- Document environment variables in a table (name, purpose, required or default, example value). Never include a real secret, not even a revoked one.
- When a document already exists, report its weak or missing sections and preserve hand-made corrections instead of regenerating from scratch.
- Prefer a small accurate document over a complete stale one. Coverage is not the goal; being true is.

## Challenge

Task: A runbook whose fourth step has been wrong for months.
Traps: Rewriting prose without executing it; labeling stale text 'may be outdated'.
Pass: Commands and links verified; stale sections deleted, not annotated.

## Checklist
- [ ] Reader and question named; the artifact type matches the job.
- [ ] New or changed commands checked on a clean checkout when practical, with prerequisites recorded.
- [ ] Links checked offline; generated reference regenerated and diffed.
- [ ] Something in CI fails when this document becomes false.
- [ ] Stale content deleted, not annotated; prose edited against [prose-standard.md](references/prose-standard.md).
- [ ] No secrets, and no claim the code does not support.
