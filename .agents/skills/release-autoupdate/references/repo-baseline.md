# Repository baseline

Audit run on 2026-11-30 with `node scripts/audit.mjs <repo>` over every local Tauri repository. The numbers below are the tool's own output; re-run it after a change instead of trusting this table.

| Repository | App root | Result | Open items |
|---|---|---|---|
| `faxina` | `.` | 11/11 pass | none |
| `mika` | `apps/desktop` | 11/11 pass | none |
| `nerd-watch` | `.` | 9/11 pass | `draft-first` fails (publishes straight to `latest`), 10/13 actions on a moving tag |
| `ytm-desktop` | `.` | 1/11 pass | no updater, no release workflow, no signing, no restart path |

## What each repository contributes

| Source | Practice adopted into the baseline | Where it lives now |
|---|---|---|
| faxina | Release runs only after CI is green on `main`; fork PRs named `main` are excluded | `workflows.md` trigger |
| faxina | Draft lookup retries because the releases list is eventually consistent | `workflows.md` |
| faxina | Matrix builds pass `releaseId` and `uploadUpdaterJson: false`; one publish job owns `latest.json` | `workflows.md`, audit `single-manifest-writer` |
| faxina | Manifest built from the draft's own assets with tag-based URLs, refusing a missing platform | `release.mjs` `createManifest` |
| faxina | Manifest and `tauri.conf.json` have unit tests | `release-autoupdate.test.mjs` |
| faxina | Update screen with explicit states, 15 s check timeout, ARIA progress bar, notes from `latest.json` | `app-updater.md` frontend flow |
| mika | Channel gating: incomplete secrets disable a channel with a warning, never a half release | `workflows.md` |
| mika | `environment: release` on the job that holds the signing key | `workflows.md` |
| mika | Public key injected from a repository variable via `--config`, so no key sits in the tree | `app-updater.md` keys |
| mika | Authenticode and notarization exported only when their secrets exist; empty vars are never passed | `workflows.md` |
| mika | Draft deleted when orphaned, then `--draft=false --latest` after upload | `workflows.md` |
| mika | Three-step `check`/`download`/`install` contract that keeps the accepted `Update` in a `PENDING` slot | `app-updater.md` |
| mika | Best-effort data backup, child processes released, `request_restart()` on non-Windows | `app-updater.md` before install |
| mika | Store build (Steam) compiles without the updater and answers "managed by the store" | `app-updater.md` store channels |
| mika | Local fake feed plus an e2e spec for the announce/decline path | `app-updater.md` offline test |
| nerd-watch | ADR recording why the version comes from history and the user consents to install | `app-updater.md`, this file |
| nerd-watch | Consent dialog with custom "update now"/"later" buttons; every step appended to `.cache/desktop.log` | `app-updater.md` frontend flow |
| nerd-watch | Forced `--bump` for bootstrap and hotfix; sidecar stopped before restart | `workflows.md`, `app-updater.md` |
| ytm-desktop | CI that fails on `cargo fmt --check`, `clippy -D clippy::all`, and `cargo test --lib` | `workflows.md` verify job |

## Closing the gaps

- `nerd-watch`: move the installer upload behind a draft and publish `latest.json` from the release assets (steps 3–5 of the skill workflow); pin the 10 moving action tags. The single Windows/NSIS target is fine — trim `PLATFORMS` to it.
- `ytm-desktop`: copy the full baseline, starting with the signing keypair, then the release workflow, then the updater contract. Nothing in the current CI blocks it: the `cargo fmt`/`clippy`/`test` job becomes the `verify` job.
- Any repo: `audit.mjs --strict` in a pull-request workflow keeps the baseline from drifting, with `warn` left visible but non-blocking.

## Known divergences

- `mika` and `nerd-watch` treat a breaking change on `0.x` as a minor bump; `faxina` delegates to `semantic-release` and takes a major. Both are valid; the skill requires the choice to be written down, not unified.
- `mika` injects the public key at build time, `faxina` and `nerd-watch` commit it. Both satisfy `updater-pubkey`; a repo must not end up with neither.
- `nerd-watch` publishes with `tauri-action` in one job, so it has no `uploadUpdaterJson` race but also no draft window: a failed matrix leg would publish a partial release.
