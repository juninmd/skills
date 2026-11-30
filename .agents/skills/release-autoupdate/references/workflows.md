## Contents

- Trigger workflow
- Per-commit workflow
- Production hardening
- Adapting

## Trigger workflow

`.github/workflows/release.yml`: plans on every push to `main`, retries on a schedule, chains the next pending commit.

```yaml
name: Release
on:
  push: { branches: [main] }
  schedule: [{ cron: "17 */6 * * *" }]
  workflow_dispatch:
permissions: { contents: read }
concurrency: { group: release-main, cancel-in-progress: false }
jobs:
  plan:
    runs-on: ubuntu-24.04
    outputs:
      candidate: ${{ steps.releases.outputs.candidate }}
      more: ${{ steps.releases.outputs.more }}
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0, persist-credentials: false }
      - run: git fetch origin main --tags
      - id: releases
        run: node scripts/release.mjs plan
        env: { GH_TOKEN: "${{ secrets.GITHUB_TOKEN }}" }
  publish:
    needs: plan
    if: needs.plan.outputs.candidate != '{}'
    permissions: { contents: write }
    uses: ./.github/workflows/release-commit.yml
    with:
      sha: ${{ fromJSON(needs.plan.outputs.candidate).sha }}
      tag: ${{ fromJSON(needs.plan.outputs.candidate).tag }}
      version: ${{ fromJSON(needs.plan.outputs.candidate).version }}
      previous-tag: ${{ fromJSON(needs.plan.outputs.candidate).previousTag }}
    secrets: inherit
  next:
    needs: [plan, publish]
    if: needs.plan.outputs.more == 'true'
    runs-on: ubuntu-24.04
    permissions: { actions: write }
    steps:
      - run: gh workflow run release.yml --ref main --repo "$GITHUB_REPOSITORY"
        env: { GH_TOKEN: "${{ secrets.GITHUB_TOKEN }}" }
```

## Per-commit workflow

`.github/workflows/release-commit.yml` (`on: workflow_call` with inputs `sha tag version previous-tag`). Jobs, in order:

1. `verify` (ubuntu): checkout `inputs.sha`, Tauri Linux deps, lint, tests, frontend build, `cargo clippy -- -D warnings`, `cargo test --locked`. Runs beside `prepare`; only `publish` waits for it, so installers never queue behind checks.
2. `prepare` (ubuntu, `contents: write`): `node scripts/release.mjs notes "$TAG" "$SHA" "$PREV" release-notes.md`, then create the release as `--draft --target "$SHA"`, or resume an existing draft with `gh release edit` (fail if the existing release is not a draft). Output `release-id` and the notes.
3. `installers` (matrix, needs `prepare`): `fail-fast: false`; `macos-latest` x `aarch64-apple-darwin` and `x86_64-apple-darwin`, `ubuntu-24.04`, `windows-latest`. Each runs checkout at the SHA, system deps, Rust + cache, package install, then writes the version without committing it:

```bash
printf '{"version":"%s"}\n' "$RELEASE_VERSION" > src-tauri/tauri.release-version.conf.json
```

   and runs `tauri-apps/tauri-action` with `releaseId`, `tagName`, `releaseDraft: true`, `uploadUpdaterJson: false`, `retryAttempts: 3`, `args: <matrix args> --config src-tauri/tauri.updater.conf.json --config src-tauri/tauri.release-version.conf.json`, and env `GITHUB_TOKEN`, `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
4. `publish` (needs `verify prepare installers`): rebuild notes, download `*.sig`, then:

```bash
gh release download "$TAG" --pattern '*.sig' --dir signatures
gh api "repos/$GITHUB_REPOSITORY/releases/$ID" > release.json
node scripts/release.mjs manifest release.json signatures release-notes.md latest.json "$TAG" "$VERSION"
gh release upload "$TAG" latest.json --clobber
gh api "repos/$GITHUB_REPOSITORY/releases/$ID" > release.json
node scripts/release.mjs verify latest.json release.json "$TAG" "$VERSION"
gh release edit "$TAG" --draft=false
```

Optional macOS Developer ID: export `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` (plus `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID` to notarize) to `GITHUB_ENV` only when set; otherwise keep `"signingIdentity": "-"` (ad-hoc) in `tauri.conf.json`.

## Production hardening

Each block below comes from a repository that already runs it in production; adopt the ones the app needs.

**Release only after CI is green, never for a fork.** Gate the trigger on the workflow run, not on the branch name alone:

```yaml
on:
  workflow_run: { workflows: [CI], types: [completed], branches: [main] }
jobs:
  version:
    if: >-
      github.event_name == 'workflow_dispatch' ||
      (github.event.workflow_run.conclusion == 'success' &&
       github.event.workflow_run.event == 'push' &&
       github.event.workflow_run.head_repository.full_name == github.repository)
```

**Wait for the draft to appear.** The releases list is eventually consistent right after creation:

```bash
for attempt in $(seq 1 10); do
  id=$(gh api "repos/$GITHUB_REPOSITORY/releases" --jq '.[] | select(.tag_name == "v1.2.3") | .id')
  if [ -n "$id" ]; then echo "id=$id" >> "$GITHUB_OUTPUT"; exit 0; fi
  sleep 3
done
echo "::error::draft release not found"; exit 1
```

**Disable a channel instead of failing it.** A missing secret must not publish a feed that breaks installed clients, and must not block the other channel:

```bash
direct=false
if [ -n "$SIGNING_KEY" ] && [ -n "$UPDATER_PUBKEY" ]; then direct=true
else echo "::warning::direct disabled: missing TAURI_SIGNING_PRIVATE_KEY or TAURI_UPDATER_PUBKEY"; fi
if [ "$GITHUB_REF" != refs/heads/main ]; then direct=false; fi
echo "direct=$direct" >> "$GITHUB_OUTPUT"
```

**Protect the job that signs.** `environment: release` (with required reviewers) sits between a compromised workflow edit and the private key. Pair it with `pnpm install --frozen-lockfile --ignore-scripts` in that job and rebuild only the one postinstall the build needs.

**Keep the Rust cache honest.** The runner image rolls `rustc` forward mid-day, which changes the cache hash and splits the 10 GB budget across two toolchains:

```yaml
- run: rustup update stable --no-self-update && rustup default stable
- uses: Swatinem/rust-cache@<sha> # v2.9.3
  with: { shared-key: direct-${{ matrix.name }}, cache-on-failure: true }
```

**Cache the Linux `.deb`s read-only.** Mirror downloads took 7–13 minutes per job; a `main`-only writer plus `actions/cache/restore` in PRs keeps it warm without letting a PR poison it.

**Flatten artifacts before upload.** `upload-artifact` with several paths preserves subdirectories and the publish job then looks for files that are not where it expects:

```bash
mkdir out && find target/release/bundle -type f \( -name '*-setup.exe*' -o -name '*.AppImage*' -o -name '*.dmg' -o -name '*.app.tar.gz*' \) -exec cp {} out/ \;
```

**Clean an orphan draft, then publish.** A failed run leaves a draft with the same tag:

```bash
gh release delete "v$VERSION" --repo "$GITHUB_REPOSITORY" --yes || true
gh release create "v$VERSION" --repo "$GITHUB_REPOSITORY" --target "$GITHUB_SHA" --draft \
  --title "App $VERSION" --notes-file notes.md *-setup.exe *-setup.exe.sig latest.json
gh release edit "v$VERSION" --repo "$GITHUB_REPOSITORY" --draft=false --latest
```

**Audit the baseline in CI.** A pull request that regresses the updater fails before merge:

```yaml
- run: node scripts/audit.mjs . --strict
```

## Adapting

- Replace the package manager steps (bun, pnpm, npm) with the repo's lockfile install; keep `--frozen-lockfile`.
- Pin third-party actions to full commit SHAs; follow the repository's contract for internal shared actions.
- Windows-only apps: keep one matrix entry and trim `PLATFORMS` in `scripts/release.mjs` to match, or `verify` fails.
- Add a workflow contract test that pins job order (`publish` needs `verify` and `installers`).
