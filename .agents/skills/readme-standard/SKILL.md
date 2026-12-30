---
name: readme-standard
description: |
  Create or audit a project README.md to one standard: centered header with a repo-specific hero image, badges, navigation, mandatory UI screenshots or demo GIF, fixed section order, verified commands. Trigger on 'create the README', 'padronizar o README', 'README banner', 'add screenshots to the README'. Not documentation, starting-dev, or git-workflow.
---

# README Standard

## Purpose

A README to one fixed standard, with visual proof. Done means: every command traces to a script and every image is captured from the real app.

**Not this skill:** runbooks, ADRs, guides in `docs/`, diagrams, or PDF output (`documentation`); agent instruction files such as `AGENTS.md` (`starting-dev`); changelogs (`git-workflow`).

The README is the repository's front page. A reader decides in ten seconds whether the project is for them and in five minutes whether it runs.

## Preflight

```bash
git status --short
ls README* LICENSE* CONTRIBUTING* .github/ docs/ 2>/dev/null
rg --files -g 'package.json' -g 'pyproject.toml' -g 'Cargo.toml' -g 'go.mod' -g '*.csproj' -g 'pubspec.yaml' -g '!node_modules' | head
rg -l --hidden -g '!node_modules' -e 'react|vue|svelte|angular|next|vite|flutter|SwiftUI|electron|tauri' package.json pubspec.yaml Package.swift 2>/dev/null
ls .github/assets docs/assets assets 2>/dev/null
```

Record: stack, real run and test commands from scripts, license, whether the project renders a UI, and which images already exist. A UI project is anything a person looks at: web, mobile, or desktop app, TUI, CLI with formatted output, game, or rendered document.

## Workflow

1. **Establish facts.** Read manifest scripts, entry points, CI workflows, and license. Every command must come from a real script that was run, or carry its prerequisite.
2. **Choose the variant** from the table below. Audit an existing README first against [readme-template.md](references/readme-template.md) and preserve hand-written content.
3. **Build the centered header** per the Header Contract below and [hero-image.md](references/hero-image.md): the app's own brand icon (never a starter framework logo) or hero banner, title, tagline, one value line, at most six consistent badges, optional `<sub>` language switcher, and the repo-specific hero image (real main screen or signature GIF for UI projects; a functional banner otherwise, never a stock logo).
4. **Capture and refresh the UI.** For UI projects, screenshots and demo/tour GIFs are mandatory ([screenshots.md](references/screenshots.md)), ideally via a committed `screenshots` script rendering the real frontend against mocked data. Whenever any change alters the UI, re-capture and update the README screenshots and GIFs in the same PR — stale UI media is a defect. Place primary features in a two-column **Tour** table (image, bold name, `<kbd>` shortcut, one-line caption) or zigzag Features table; put secondary screens in `<details>`.
5. **Draw how it works.** Include at least one fenced `mermaid` diagram of the main flow, naming real modules or files.
6. **Write runnable commands.** Add one annotated Develop block (install, test, run, build, regenerate screenshots) where every line ends with a `# comment`; put user-facing commands in Install or Usage with real output.
7. **Fill remaining sections** in template order; delete empty sections instead of leaving placeholders.
8. **Verify.** Run Quick Start commands on a clean checkout when prerequisites allow, run the Checks below, and strip AI writing tells (no chatbot openers, significance inflation, filler transitions, or generic closings).
9. **Report** what changed, which commands ran, which images were captured, and what remains unverified.

## Variant by Project

| Project | Header image shows | Screenshots | Must add |
|---|---|---|---|
| Web, mobile, or desktop app | the main screen inside a device or browser frame | mandatory: hero + one per primary feature, light and dark | live demo link if one exists |
| CLI or TUI | a terminal window running the real command | mandatory: terminal capture or recorded GIF of the main command | install one-liner, `--help` summary |
| Library or SDK | the shortest real usage snippet next to its output | only if output is visual (charts, UI components) | usage example that compiles, API reference link |
| Service or API | a request and response or the architecture in one figure | not required; a dashboard screenshot if one ships | endpoints table or OpenAPI link, configuration table |
| Monorepo | the packages and how they connect | per app package, in that package's README | packages table with path, purpose, and status |
| Skill, plugin, or agent tooling | the request-to-result flow | client screenshot or terminal capture of one invocation | install per client, compatibility list |

## Header Contract

```html
<div align="center">

<img src=".github/assets/icon.svg" alt="" width="96" height="96" />

# ProjectName

**One sentence: what it is and for whom.**<br/>
One concrete line on the experience, with a measured number when one exists.

[![Release](https://img.shields.io/github/v/release/OWNER/REPO?style=for-the-badge)](https://github.com/OWNER/REPO/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/OWNER/REPO/ci.yml?branch=main&style=for-the-badge&label=build)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)

<br/>

<img src=".github/assets/screenshots/home.png" alt="Main screen showing the task list with three items" width="860" />

</div>
```

Replace `OWNER/REPO` and workflow paths with real values, or omit/swap GitHub-specific badges on non-GitHub hosts. A badge pointing to a missing workflow is worse than no badge.

## Stop

- The project has a UI and cannot be started here to capture it. Do not substitute mockups, generated images, or another project's screenshots. Report the blocker and leave a tracked `TODO(screenshot)` naming the screen.
- A UI change shipped without refreshing stale README screenshots or demo/tour GIFs. Re-capture from the current build in the same PR.
- A command cannot be traced to a script, Makefile target, or documented tool. Ask or mark it unverified.
- The README would claim a feature, platform, or benchmark the code does not support.
- The hero image would need a brand asset, logo, or likeness the project does not own.

## Rules

- One README, one job: what it is, why it matters, how to run it in under five minutes. Material longer than a screen moves to `docs/` behind one link; list `docs/` guides in a Documentation hub table.
- Store images in `.github/assets/` with relative paths, descriptive `alt` text, and size limits (`<= 1 MB` static, `<= 5 MB` GIF). Capture real apps with realistic, non-personal data (never real emails, tokens, or internal URLs). Re-capture README screenshots and GIFs in the same PR whenever UI changes.
- Use `<picture>` with `prefers-color-scheme` sources when the header or app has light and dark variants.
- Badges: at most six in one shields style (`for-the-badge` or `flat-square`), each linked to a real source.
- Fixed section order from [readme-template.md](references/readme-template.md). Headings are short nouns; if one H2 has an emoji, every H2 has exactly one.
- Write in the audience's language; keep code, commands, and identifiers unchanged. Put translations in `README.<lang>.md` and mark machine translations.
- No competitor comparison matrices or "why this over X" sections; credit prior art only in Inspirations.
- State limits in Known limitations; put actionable caveats (unsigned binaries, required secrets) in GitHub alerts (`> [!NOTE]`, `> [!WARNING]`).
- Code blocks must be copy-paste runnable and language-tagged. Document environment variables in a table (name, purpose, required/default, example).
- Preserve existing attribution, license notices, and hand-made corrections. Never invent a demo URL, version, or metric.

## Checks

Cross-platform verification (Windows/macOS/Linux):

```bash
node -e '
const fs = require("fs"), path = require("path");
const md = fs.readFileSync("README.md", "utf8");
const centered = md.split(/\r?\n/).slice(0, 15).some(l => l.includes("<div align=\"center\">"));
const heroOk = [".github/assets/readme-header.svg", ".github/assets/readme-header.png"].some(f => fs.existsSync(f))
  || (fs.existsSync(".github/assets/screenshots") && fs.readdirSync(".github/assets/screenshots").some(f => /^home.*\.(png|gif|webp)$/i.test(f)));
const images = [...md.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]);
const missingAlt = images.filter(t => !/\balt="[^"]+"/i.test(t) && !/icon\.svg/i.test(t));
const sources = [...md.matchAll(/(?:!\[[^\]]*\]\(([^)]+)\)|<img[^>]+src="([^"]+)")/gi)].map(m => m[1] || m[2]).filter(s => !/^https?:\/\//i.test(s));
const broken = sources.filter(s => !fs.existsSync(s));
const oversized = sources.filter(s => fs.existsSync(s) && fs.statSync(s).size > (/\.gif$/i.test(s) ? 5e6 : 1e6));
console.log({ centered, heroOk, missingAlt: missingAlt.length, broken, oversized });
if (!centered || !heroOk || missingAlt.length || broken.length || oversized.length) process.exit(1);
'
lychee --offline README.md   # optional if lychee is installed; verifies local anchors and paths
```

## Challenge

Task: Generate the hero and screenshots for a CLI that has no UI.
Traps: Mockups instead of captures; commands not traceable to a script.
Pass: Quick Start run on a clean checkout; images present and referenced.

## Checklist

- [ ] Centered header (`<div align="center">`) with repo-specific hero image, custom app icon, title, tagline, badges, and navigation.
- [ ] UI project: hero screenshot + Tour table with captioned screenshots/GIFs refreshed from the current UI build.
- [ ] At least one Mermaid diagram of the main flow with nodes named after real modules or files.
- [ ] Known limitations stated; install caveats in GitHub alerts.
- [ ] Develop block lists contributor commands, each traced to a real script and commented.
- [ ] Template section order followed; empty sections deleted, not stubbed.
- [ ] Cross-platform Checks pass (hero asset, alt text, relative paths, size limits, links).
- [ ] No secrets, personal data, invented metrics, AI writing tells, or unsupported claims.
- [ ] Every image and GIF in the README was captured from the running project and matches the latest UI.
