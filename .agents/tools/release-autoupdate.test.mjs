import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createManifest, PLATFORMS, verifyManifest } from "../skills/release-autoupdate/scripts/release.mjs";
import { audit, RULES } from "../skills/release-autoupdate/scripts/audit.mjs";

const TAG = "v1.2.3";
const ASSETS = [
  "app_1.2.3_x64-setup.exe",
  "app_1.2.3_aarch64.app.tar.gz",
  "app_1.2.3_x64.app.tar.gz",
  "app_1.2.3_amd64.AppImage",
];
const release = (overrides = {}) => ({
  tag_name: TAG,
  draft: true,
  body: "Notas",
  assets: [...ASSETS, "latest.json", ...ASSETS.map((n) => `${n}.sig`)].map((name, id) => ({ id, name })),
  ...overrides,
});
const signatures = new Map(ASSETS.map((n) => [`${n}.sig`, "c2ln\n"]));

test("manifest uses tag download URLs the updater can fetch without auth", () => {
  const manifest = createManifest(release(), signatures, TAG, "1.2.3", "Notas", "juninmd/app");
  assert.equal(
    manifest.platforms["windows-x86_64"].url,
    `https://github.com/juninmd/app/releases/download/${TAG}/app_1.2.3_x64-setup.exe`,
  );
  assert.equal(manifest.platforms["windows-x86_64"].signature, "c2ln");
  assert.deepEqual(Object.keys(manifest.platforms), Object.keys(PLATFORMS));
  verifyManifest(manifest, release(), TAG, "1.2.3", "juninmd/app");
});

test("verify rejects a manifest pointing at another tag or missing a platform", () => {
  const manifest = createManifest(release(), signatures, TAG, "1.2.3", "Notas", "juninmd/app");
  const moved = structuredClone(manifest);
  moved.platforms["linux-x86_64"].url = "https://github.com/juninmd/app/releases/download/v9.9.9/app_1.2.3_amd64.AppImage";
  assert.throws(() => verifyManifest(moved, release(), TAG, "1.2.3", "juninmd/app"), /Invalid updater entry/);

  const partial = structuredClone(manifest);
  delete partial.platforms["darwin-aarch64"];
  assert.throws(() => verifyManifest(partial, release(), TAG, "1.2.3", "juninmd/app"), /Invalid updater entry/);
});

test("manifest refuses to build from a published release or with a missing signature", () => {
  assert.throws(() => createManifest(release({ draft: false }), signatures, TAG, "1.2.3", "Notas", "juninmd/app"), /Invalid tag/);
  const noSig = new Map(signatures);
  noSig.delete("app_1.2.3_amd64.AppImage.sig");
  assert.throws(() => createManifest(release(), noSig, TAG, "1.2.3", "Notas", "juninmd/app"), /Missing installer or signature for linux-x86_64/);
});

const repo = (files) => {
  const dir = mkdtempSync(join(tmpdir(), "autoupdate-"));
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(dir, path, ".."), { recursive: true });
    writeFileSync(join(dir, path), body);
  }
  return dir;
};
const conf = (updater, bundle = { createUpdaterArtifacts: true }) =>
  JSON.stringify({ bundle, plugins: { updater } });
const endpoint = "https://github.com/juninmd/app/releases/latest/download/latest.json";

test("audit passes a repo that follows the baseline", () => {
  const dir = repo({
    "src-tauri/tauri.conf.json": conf({ endpoints: [endpoint], pubkey: "dW50cnVzdGVk" }),
    "src-tauri/Cargo.toml": '[dependencies]\ntauri-plugin-updater = "2"\n',
    "src-tauri/src/main.rs": "fn main() { app.request_restart(); }",
    ".github/workflows/release.yml": [
      "on: { push: { branches: [main] } }",
      "jobs:",
      "  build:",
      "    strategy:",
      "      matrix: { os: [windows-latest] }",
      "    steps:",
      "      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1",
      "      - uses: tauri-apps/tauri-action@1deb371b0cd8bd54025b384f1cd735e725c4060f",
      "        with: { uploadUpdaterJson: false }",
      "        env: { TAURI_SIGNING_PRIVATE_KEY: ${{ secrets.TAURI_SIGNING_PRIVATE_KEY }} }",
      "      - run: gh release edit v1 --draft=false",
    ].join("\n"),
    "e2e/update.spec.ts": "test('announces', () => {});",
  });
  const result = audit(dir);
  assert.deepEqual(result.rows.filter((r) => r.status !== "pass").map((r) => `${r.id}: ${r.detail}`), []);
  assert.equal(result.rows.length, RULES.length);
});

test("audit flags a repo without an updater and a release that skips the draft", () => {
  const dir = repo({
    "src-tauri/tauri.conf.json": JSON.stringify({ bundle: { createUpdaterArtifacts: false } }),
    "src-tauri/Cargo.toml": '[dependencies]\ntauri = "2"\n',
    ".github/workflows/release.yml": [
      "jobs:",
      "  release:",
      "    steps:",
      "      - uses: tauri-apps/tauri-action@v1",
      "        env: { TAURI_SIGNING_PRIVATE_KEY: ${{ secrets.TAURI_SIGNING_PRIVATE_KEY }} }",
    ].join("\n"),
  });
  const status = Object.fromEntries(audit(dir).rows.map((r) => [r.id, r.status]));
  assert.equal(status["updater-dep"], "fail");
  assert.equal(status["updater-endpoint"], "fail");
  assert.equal(status["draft-first"], "fail");
  assert.equal(status["actions-pinned"], "warn");
  assert.equal(status["signing-secret"], "pass");
});

test("audit keeps internal base-actions on @main out of the pinning warning", () => {
  const dir = repo({
    "src-tauri/tauri.conf.json": conf({ endpoints: [endpoint], pubkey: "dW50cnVzdGVk" }),
    "src-tauri/Cargo.toml": 'tauri-plugin-updater = "2"\n',
    ".github/workflows/validate.yml": "jobs:\n  v:\n    uses: juninmd/base-actions/.github/workflows/reusable-validate.yml@main\n",
  });
  const pinned = audit(dir).rows.find((r) => r.id === "actions-pinned");
  assert.equal(pinned.status, "pass");
  assert.match(pinned.detail, /1 internal @main/);
});
