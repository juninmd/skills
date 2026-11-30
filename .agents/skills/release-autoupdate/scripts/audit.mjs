#!/usr/bin/env node
// Read-only audit of a Tauri 2 repository against the auto-update baseline.
// Usage: node scripts/audit.mjs <repo> [--strict] [--json]
// Exit 1 only with --strict when a rule fails; warnings never fail the audit.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SKIP = new Set(["node_modules", "target", ".git", "dist", "build", "gen"]);
export const RULES = ["updater-dep", "updater-endpoint", "updater-pubkey", "updater-artifacts", "release-workflow",
  "draft-first", "single-manifest-writer", "signing-secret", "actions-pinned", "restart-after-install", "e2e-feed"];

const read = (file) => (existsSync(file) ? readFileSync(file, "utf8") : "");
const walk = (dir, filter, out = []) => {
  if (!existsSync(dir) || out.length > 400) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, filter, out);
    else if (filter(path)) out.push(path);
  }
  return out;
};

/** The Tauri app root: repo root or a workspace member such as apps/desktop. */
export function findAppRoot(repo) {
  const apps = existsSync(join(repo, "apps"))
    ? readdirSync(join(repo, "apps"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => join(repo, "apps", e.name))
    : [];
  return [repo, ...apps].find((dir) => existsSync(join(dir, "src-tauri", "tauri.conf.json"))) ?? repo;
}

const remoteSlug = (repo) => {
  try {
    const url = execFileSync("git", ["-C", repo, "remote", "get-url", "origin"], { encoding: "utf8" }).trim();
    return url.replace(/\.git$/, "").split(/[/:]/).slice(-2).join("/");
  } catch {
    return "";
  }
};

export function audit(repo) {
  const root = findAppRoot(repo);
  const conf = read(join(root, "src-tauri", "tauri.conf.json"));
  const cargo = read(join(root, "src-tauri", "Cargo.toml"));
  const workflows = walk(join(repo, ".github", "workflows"), (p) => /\.ya?ml$/.test(p));
  const release = workflows.filter((p) => /release/i.test(p)).map(read).join("\n");
  const allWorkflows = workflows.map(read).join("\n");
  const rust = walk(join(root, "src-tauri", "src"), (p) => p.endsWith(".rs")).map(read).join("\n");
  const frontend = walk(root, (p) => /\.(ts|tsx|js|jsx|svelte|vue)$/.test(p) && !p.includes("src-tauri"))
    .filter((p) => !/\.test\.|\.spec\./.test(p)).map(read).join("\n");
  const slug = remoteSlug(repo);
  const row = (id, status, detail) => ({ id, status, detail });

  let updater = {};
  try {
    updater = JSON.parse(conf).plugins?.updater ?? {};
  } catch {
    // A malformed conf surfaces as a failed endpoint rule, not a throw.
  }
  const endpoints = updater.endpoints ?? [];
  const pubkey = (updater.pubkey ?? "").trim();
  const ciInjects = (pattern) => new RegExp(pattern, "i").test(release);

  const rows = [];
  rows.push(row("updater-dep", /tauri-plugin-updater/.test(cargo) ? "pass" : "fail",
    /tauri-plugin-updater/.test(cargo) ? "tauri-plugin-updater in Cargo.toml" : "tauri-plugin-updater missing"));

  const feedOk = endpoints.some((e) => /\/releases\/latest\/download\/latest\.json$/.test(e));
  const feedOwn = slug ? endpoints.some((e) => e.includes(slug)) : true;
  rows.push(row("updater-endpoint", feedOk && feedOwn ? "pass" : ciInjects("endpoints") ? "pass" : "fail",
    feedOk && feedOwn ? endpoints[0]
      : ciInjects("endpoints") ? "injected from CI config"
        : endpoints.length ? `unexpected endpoint: ${endpoints[0]}` : "no plugins.updater.endpoints"));

  const pubkeyOk = pubkey.length > 0 && !/\s/.test(pubkey);
  rows.push(row("updater-pubkey", pubkeyOk ? "pass" : ciInjects("pubkey") ? "pass" : "fail",
    pubkeyOk ? "committed, single line" : ciInjects("pubkey") ? "injected from CI variable" : "no committed pubkey"));

  let artifacts = false;
  try {
    const bundle = JSON.parse(conf).bundle ?? {};
    artifacts = bundle.createUpdaterArtifacts === true || bundle.createUpdaterArtifacts === "v1Compatible";
  } catch {
    // handled below
  }
  const ciArtifacts = ciInjects("createUpdaterArtifacts");
  rows.push(row("updater-artifacts", artifacts || ciArtifacts ? "pass" : "fail",
    artifacts ? "bundle.createUpdaterArtifacts set" : ciArtifacts ? "set in CI config" : "installers are not signed for the updater"));

  rows.push(row("release-workflow", release ? "pass" : "fail", release ? "release workflow found" : "no .github/workflows/release*.yml"));

  const draft = /--draft|draft:\s*true|releaseDraft|--draft=false/.test(release);
  rows.push(row("draft-first", draft ? "pass" : "fail", draft ? "release is drafted before publishing" : "publishes straight to latest"));

  const matrix = /^\s*matrix:/m.test(release);
  const singleWriter = /uploadUpdaterJson:\s*false/.test(release) || !/tauri-apps\/tauri-action/.test(release);
  rows.push(row("single-manifest-writer", !matrix || singleWriter ? "pass" : "warn",
    !matrix ? "single build job" : singleWriter ? "manifest written once, outside the build matrix" : "parallel builds can overwrite latest.json"));

  const signing = /TAURI_SIGNING_PRIVATE_KEY:\s*\$\{\{\s*secrets\./.test(release);
  const leaked = /TAURI_SIGNING_PRIVATE_KEY:\s*(?!\s*\$\{\{)/.test(release);
  rows.push(row("signing-secret", leaked ? "fail" : signing ? "pass" : "warn",
    leaked ? "signing key written into the workflow" : signing ? "key comes from secrets" : "no signing key reference in the release workflow"));

  const uses = [...allWorkflows.matchAll(/^\s*(?:-\s*)?uses:\s*([^\s#]+)/gm)].map((m) => m[1]);
  const remote = uses.filter((u) => !u.startsWith("./"));
  // Internal base-actions are consumed from @main by policy, never by SHA.
  const internal = remote.filter((u) => /^juninmd\/base-actions\//.test(u)).length;
  const unpinned = remote.filter((u) => !/@[0-9a-f]{40}$/.test(u) && !/^juninmd\/base-actions\//.test(u));
  rows.push(row("actions-pinned", unpinned.length === 0 ? "pass" : "warn",
    unpinned.length === 0 ? `${remote.length - internal} remote actions pinned by SHA${internal ? `; ${internal} internal @main` : ""}` : `${unpinned.length}/${remote.length} actions on a moving tag`));

  const restarts = /request_restart|\.restart\(\)/.test(rust) || /relaunch\(/.test(frontend);
  rows.push(row("restart-after-install", restarts ? "pass" : "warn",
    restarts ? "restarts after install" : "install without an explicit restart"));

  const e2e = /update[-_.]?(feed|announce)|MIKA_E2E_UPDATE|fake-update|update\.spec/i.test(`${frontend}${rust}`)
    || walk(repo, (p) => /update.*\.(spec|test)\.[tj]s$/.test(p)).length > 0;
  rows.push(row("e2e-feed", e2e ? "pass" : "warn", e2e ? "update flow has a fake feed/spec" : "no offline test of the update flow"));

  return { repo, root, slug, rows };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const target = args.find((a) => !a.startsWith("--")) ?? ".";
  const result = audit(target);
  if (args.includes("--json")) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`# ${result.repo} (app root: ${result.root === result.repo ? "." : result.root.replace(result.repo, ".")})\n`);
    for (const r of result.rows) console.log(`${r.status.padEnd(4)} ${r.id.padEnd(22)} ${r.detail}`);
    const failed = result.rows.filter((r) => r.status === "fail").length;
    const warned = result.rows.filter((r) => r.status === "warn").length;
    console.log(`\n${RULES.length - failed - warned}/${RULES.length} pass, ${warned} warn, ${failed} fail`);
  }
  if (args.includes("--strict") && result.rows.some((r) => r.status === "fail")) process.exit(1);
}
