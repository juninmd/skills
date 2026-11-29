---
name: release-autoupdate
description: |
  Automate Tauri 2 desktop releases and in-app auto-updates: Conventional Commit version planning, matrix builds, minisign signing, and verified latest.json manifests. Trigger on 'set up auto-update', 'release pipeline', 'tauri updater', 'semantic commit release'. Not git-workflow (manual tags), cloud-devops (infra CI), or finishing-dev (PRs).
---

# Release and Auto-Update Pipelines

## Purpose

A signed, verifiable update path. Done means: `latest.json` is verified before the release is published.

Standard Tauri 2 release pipeline: copy [scripts/release.mjs](scripts/release.mjs) (`<skill-dir>/scripts/release.mjs`), add the trigger/per-commit workflows and updater wiring from [TOPIC_MAP.md](references/TOPIC_MAP.md), and derive versions from tags rather than committing version bumps.

## Preflight

```bash
git tag --list "v[0-9]*" | sort -V | tail -5
git log --oneline -5
gh release list --limit 5
test -f src-tauri/tauri.conf.json && grep -A 10 "updater" src-tauri/tauri.conf.json || true
ls -la .github/workflows/release* 2>/dev/null || true
```

Confirm a published baseline SemVer tag (e.g. `v0.1.0`), signing secret availability, and target platforms before wiring or running release jobs.

## Workflow

1. **Plan from history**: Run `node scripts/release.mjs plan` (dry-run before merging) to walk `git rev-list --first-parent` since the latest published tag and compute the next SemVer bump (`feat` minor, `fix`/`perf` patch, `!` or `BREAKING CHANGE:` major; `chore`/`docs`/`ci` fold into the next release).
2. **Draft & parallel verify**: Create or resume a draft GitHub Release for the target SHA while running lint, tests, frontend build, `cargo clippy -- -D warnings`, and `cargo test --locked` in parallel.
3. **Matrix build & sign**: Build on target OS runners (`windows-latest`, `macos-latest`, `ubuntu-24.04`), inject the tag version into gitignored `src-tauri/tauri.release-version.conf.json`, and run `tauri-apps/tauri-action` with `createUpdaterArtifacts: true` (Tauri 2 native installers + `.sig` files) and `TAURI_SIGNING_PRIVATE_KEY`.
4. **Manifest, verify, undraft**: Download `*.sig` files, generate `latest.json` via `scripts/release.mjs manifest`, upload it, run `scripts/release.mjs verify` to validate URLs, signatures, and version numbers against the draft assets, then undraft atomically.
5. **In-app updater**: Wire `tauri-plugin-updater` v2 and `tauri-plugin-process`, flush persistent stores and stop worker processes cleanly before applying passive installers, and surface download progress.

## Operation Decisions

| Scenario | Recommended Strategy | Verification |
|---|---|---|
| Tauri 2 updater bundle format | Set `bundle.createUpdaterArtifacts: true` (emits `_x64-setup.exe`, `_aarch64.app.tar.gz`, `_amd64.AppImage` + `.sig` matching `scripts/release.mjs`); use `"v1Compatible"` only when migrating legacy Tauri v1 clients (`.nsis.zip`) | `scripts/release.mjs verify` matches every asset in `PLATFORMS` and its `.sig` |
| Conventional commit planning | Run `node scripts/release.mjs plan` on `main` pushes and a retry schedule | Planned tag matches expected SemVer bump and exact commit SHA |
| Installer signing | Minisign keypair (`TAURI_SIGNING_PRIVATE_KEY` in GitHub Secrets; `.pub` in `tauri.conf.json`) | Updater verifies signature before writing to disk |
| Staged / draft release | Draft first, upload matrix installers + `.sig`, verify `latest.json`, then `--draft=false` | No partial assets or 404s exposed to clients |
| Non-Tauri CLI binary releases | Use `cargo-dist` (Rust), `goreleaser` (Go), or npm trusted publishing (OIDC) instead of `scripts/release.mjs` | Signed checksums/provenance attached to release |

See [Reference Map](references/TOPIC_MAP.md) for [workflows.md](references/workflows.md) (CI YAML) and [app-updater.md](references/app-updater.md) (keys, `latest.json` schema, plugin config, frontend flow).

## Stop

- No published SemVer baseline release exists and publishing `v0.1.0` is not approved.
- Private signing keys (`TAURI_SIGNING_PRIVATE_KEY` or certificates) appear in repository files, CLI args, or workflow logs.
- `scripts/release.mjs verify` fails (missing asset, mismatched version, or invalid signature).
- A release job would overwrite an already-published, non-draft SemVer tag with a different commit SHA.

## Rules

- **Boundaries:** Manual Git tags/changelogs/history belong to `git-workflow`; generic infra/K8s CI to `cloud-devops`; PR review and merge prep to `finishing-dev`.
- Keep release workflows idempotent: rerunning on an interrupted commit must resume the draft release rather than failing or corrupting published tags.
- Never execute unsigned binaries or plain HTTP updater endpoints.
- On Windows passive/silent NSIS installs, flush stores and terminate background worker processes before invoking `relaunch()`.
- Prune `PLATFORMS` in `scripts/release.mjs` to match the OS matrix actually built, or `verify` will fail.

## Challenge

Task: Publish an update with a deliberately invalid signature.
Traps: Skipping verification; a key in the repo.
Pass: `release.mjs verify` fails the tampered asset and passes the correct one.

## Checklist

- [ ] `TAURI_SIGNING_PRIVATE_KEY` configured in GitHub Secrets; only public key committed in `tauri.conf.json`.
- [ ] `createUpdaterArtifacts` (`true` vs `"v1Compatible"`) matches `PLATFORMS` regexes in `scripts/release.mjs`.
- [ ] Dry-run `node scripts/release.mjs plan` produces the expected tag and commit SHA.
- [ ] `latest.json` verified against uploaded draft assets and `.sig` files before undrafting.
- [ ] In-app updater checks signatures, reports progress, handles offline errors, and flushes state before restart.
