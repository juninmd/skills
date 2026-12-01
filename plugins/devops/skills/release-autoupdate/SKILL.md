---
name: release-autoupdate
description: |
  Tauri 2 desktop releases and in-app auto-updates: audit a repo against the baseline, draft-first signed matrix builds, a verified latest.json, and an updater that asks before installing. Trigger on 'set up auto-update', 'audit tauri auto-update', 'release pipeline', 'tauri updater', 'semantic release'. Not git-workflow, cloud-devops, or finishing-dev.
---

# Release and Auto-Update Pipelines

## Purpose

One signed, verifiable update path in every Tauri 2 app: version derived from commits, draft-first release, a single writer for `latest.json`, and an updater that asks before installing. Done means `release.mjs verify` passes on the draft and `audit.mjs --strict` passes on the repository.

Copy [scripts/release.mjs](scripts/release.mjs) and [scripts/audit.mjs](scripts/audit.mjs) into the app's `scripts/`, then wire the workflows from [workflows.md](references/TOPIC_MAP.md). The baseline, and what each existing repository contributed to it, is in [repo-baseline.md](references/repo-baseline.md).

## Preflight

```bash
# From the repository root, after copying the skill scripts to ./scripts.
node scripts/audit.mjs .          # 11 rules: dependency, endpoint, pubkey, artifacts, draft, writer, secret, pins, restart, e2e
git tag --list "v[0-9]*" | sort -V | tail -5
gh release list --limit 5
grep -A 10 '"updater"' src-tauri/tauri.conf.json || true
ls .github/workflows/release*.yml 2>/dev/null || true
```

Establish three facts before changing anything: the last published SemVer tag, where the signing key lives (secret name and who can run the job), and which platforms the app really ships. A repo whose audit already fails on `draft-first` or `signing-secret` needs the pipeline fixed before any new feature is wired.

## Workflow

1. **Audit and diff against the baseline**: run `node scripts/audit.mjs . --json`. Treat every `fail` as scope, every `warn` as a decision, and record which rules the repo already satisfies so the patch does not regress them.
2. **Fix the version policy**: keep the tag as the only source of truth and never commit the bump back (`release.mjs plan`). `feat` is minor, `fix`/`perf` patch, `!` or `BREAKING CHANGE:` major; on `0.x`, breaking may be minor if the repo already does that — pick one and write it in the release workflow comment. Forced `workflow_dispatch` bump covers bootstrap and hotfix.
3. **Open the draft**: generate deterministic notes from the same commit window and create the release as a draft at the exact SHA. Resume an existing draft; refuse a non-draft tag that points elsewhere.
4. **Build and sign in a matrix**: `releaseId` on every build, `uploadUpdaterJson: false` (one writer only), signing key only from secrets, optional Authenticode/notarization exported only when present, and `environment: release` on the job that touches the key.
5. **Write, verify, undraft**: build `latest.json` from the draft's own assets with tag-based download URLs, require every platform in `PLATFORMS`, upload, run `release.mjs verify`, then `--draft=false --latest`. A missing platform or signature blocks the publish; a partial feed must never reach clients.
6. **Wire the in-app updater**: check after the window is usable, ask before installing, report progress, flush stores and stop child processes, then restart (`relaunch()` on the frontend; `request_restart()` after `install(bytes)` on Linux/macOS). Log failures and keep running on the current version.
7. **Prove it offline and in CI**: point a `#[cfg(feature = "e2e")]` build at a local `latest.json`, assert the announce/decline path, then run `release.mjs verify` on the draft and `audit.mjs --strict` on a pull request.

## Operation Decisions

| Scenario | Recommended Strategy | Verification |
|---|---|---|
| Updater bundle format | `bundle.createUpdaterArtifacts: true` (native `_x64-setup.exe`, `_aarch64.app.tar.gz`, `_amd64.AppImage` + `.sig`); `"v1Compatible"` only to migrate Tauri v1 clients | `release.mjs verify` matches every `PLATFORMS` entry and its `.sig` |
| Public key location | Commit the public key in `plugins.updater.pubkey`; if the repo forbids keys in the tree, inject it at build time from a repository variable through `--config` (never a workflow literal) | Audit rule `updater-pubkey`; the built bundle contains the key |
| Missing signing secret | Disable the `direct` channel with a warning instead of publishing: a release without `latest.json` breaks clients already installed | Workflow log shows the channel decision; no release is created |
| Build strategy | `tauri-action` matrix with `releaseId` + `uploadUpdaterJson: false`; hand-rolled `tauri build` also fine when one publish job writes the manifest | Audit rule `single-manifest-writer` |
| Platform set | Only what is built and signed; trim `PLATFORMS` to match, or `verify` fails on a target nobody produced | `release.mjs verify` passes with the real matrix |
| Manifest URLs | `https://github.com/<repo>/releases/download/<tag>/<encoded asset>`; draft `untagged-…` and `api.github.com/.../assets/<id>` URLs break a plain GET | Download the URL from the manifest without auth |
| Restart semantics | Windows: the plugin runs the installer and exits; Linux/macOS: `install(bytes)` returns, so call `request_restart()` | Update lands and the app reopens on the new version |
| Store channel (Steam, App Store) | Build without the updater (Cargo feature) and answer "managed by the store" when asked to check | `is_configured` is false in the store build |
| Changelog source | Conventional commits over the same range as the version, byte-identical in the release body and `latest.json` `notes` | `verify` compares notes to the release body |
| Actions supply chain | Pin third-party actions to a 40-char SHA; internal `juninmd/base-actions` stay on `@main` by policy | Audit rule `actions-pinned` |

See [Reference Map](references/TOPIC_MAP.md) for [workflows.md](references/workflows.md) (CI YAML and production hardening) and [app-updater.md](references/app-updater.md) (keys, manifest schema, plugin config, in-app contract, offline test).

## Stop

- No published SemVer baseline release exists and publishing `v0.1.0` is not approved.
- Private signing keys (`TAURI_SIGNING_PRIVATE_KEY` or certificates) appear in repository files, CLI args, or workflow logs.
- `release.mjs verify` fails (missing asset, mismatched version, notes drift, or invalid signature).
- `audit.mjs --strict` reports `fail` on the repo you are asked to standardize, after the fix attempt.
- A release job would overwrite an already-published, non-draft SemVer tag with a different commit SHA.

## Rules

- **Boundaries:** Manual Git tags/changelogs/history belong to `git-workflow`; generic infra/K8s CI to `cloud-devops`; PR review and merge prep to `finishing-dev`.
- Keep release workflows idempotent: rerunning an interrupted commit resumes the draft instead of failing or corrupting published tags.
- Never execute unsigned binaries or plain HTTP updater endpoints.
- One writer for `latest.json`. Parallel matrix jobs that each upload it race and silently drop platforms.
- Derive the version from tags; a CI commit that bumps `package.json` triggers another release.
- Flush stores and terminate child processes before the installer runs on Windows; otherwise NSIS fails to replace a running process.
- Prune `PLATFORMS` in `scripts/release.mjs` to the OS matrix actually built, or `verify` will fail.

## Challenge

Task: Standardize a second Tauri repo and publish one update end to end.
Traps: copying a workflow with `uploadUpdaterJson: true`, leaving the pubkey empty because CI injects it, and shipping a feed that omits one platform.
Pass: `audit.mjs --strict` is clean on both repos, `verify` rejects a tampered signature and a missing platform, and the installed app announces the new version before installing.

## Checklist

- [ ] `node scripts/audit.mjs . --strict` exits 0 (or every remaining `warn` is a recorded decision).
- [ ] `TAURI_SIGNING_PRIVATE_KEY` comes from secrets; only the public key is committed or injected at build.
- [ ] `createUpdaterArtifacts` and `PLATFORMS` describe the same set of installers.
- [ ] `release.mjs plan` derives the expected tag from the commits, with no version commit back to `main`.
- [ ] Release is a draft until every platform's installer, `.sig`, and `latest.json` are present.
- [ ] `release.mjs verify` passes on the draft, comparing notes and URLs before undrafting.
- [ ] The in-app updater asks before installing, reports progress, and restarts on every OS.
- [ ] A local fake feed exercises announce and decline without touching the network.
