import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const DEFAULT_REGISTRY = "https://registry.npmjs.org";
// The official Vite packument exceeds 37 MiB; keep a bound above real registry data.
export const MAX_RESPONSE = 64 * 1024 * 1024;
const DEFAULT_CONCURRENCY = 6;
const TIMEOUT_MS = 15_000;
const GLOBAL_MS = 120_000;
const MAX_ATTEMPTS = 3;

/** Registry from explicit option, then pnpm-workspace `registry:`, then .npmrc `registry=` (#91); default official npm. Credentials in the URL are refused. */
export function resolveRegistry({ registry, workspaceText = "", npmrcText = "" } = {}) {
  let raw = registry;
  if (!raw && workspaceText) {
    const m = workspaceText.match(/^registry:\s*(\S+)\s*$/m);
    if (m) raw = m[1];
  }
  if (!raw && npmrcText) {
    const m = npmrcText.match(/^registry\s*=\s*(\S+)\s*$/m);
    if (m) raw = m[1];
  }
  if (!raw) return DEFAULT_REGISTRY;
  let url;
  try { url = new URL(raw); } catch { throw new Error("invalid registry URL"); }
  if (url.username || url.password) throw new Error("registry URL must not contain credentials");
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("registry URL must be http(s)");
  return url.toString().replace(/\/+$/, "");
}

export function resolveConcurrency(value, env = process.env) {
  const n = Number(value ?? env.CHECK_DEPENDENCY_AGE_CONCURRENCY);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_CONCURRENCY;
  return Math.min(32, Math.floor(n));
}

// Lockfile keys can embed attacker-controlled text (the existing tests pin this):
// name the failing key only when it is a plain safe package key.
const safeErrorKey = (key) => (/^[^\s]{1,120}$/.test(key) && !key.includes("://")) ? key : "<redacted key>";

export function parseLockfile(text) {
  const lock = parse(text);
  if (!lock || !/^9(?:\.0)?$/.test(String(lock.lockfileVersion))) {
    throw new Error("unsupported pnpm lockfile major; expected pnpm lockfileVersion 9");
  }
  const packages = lock.packages;
  if (!packages || typeof packages !== "object" || !Object.keys(packages).length) {
    throw new Error("lockfile has no package records");
  }
  const records = new Map();
  for (const [key, value] of Object.entries(packages)) {
    const match = key.match(/^(@[a-z0-9._~-]+\/[a-z0-9._~-]+|[a-z0-9._~-]+)@(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)(?:\([^)]*\))?$/i);
    if (!match || !value?.resolution?.integrity || value.resolution.tarball || value.resolution.repo) {
      throw new Error(`unsupported or incomplete registry package record: ${safeErrorKey(key)}`);
    }
    const [name, version] = match.slice(1);
    if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) throw new Error(`invalid package version: ${key}`);
    if (!/^sha(512|256)-[A-Za-z0-9+/=]+$/.test(value.resolution.integrity)) throw new Error(`invalid integrity: ${key}`);
    const id = `${name}@${version}`;
    if (records.has(id) && records.get(id).integrity !== value.resolution.integrity) {
      throw new Error(`conflicting locked integrity for ${id}`);
    }
    if (!records.has(id)) records.set(id, { name, version, integrity: value.resolution.integrity, lockKeys: [] });
    records.get(id).lockKeys.push(key);
  }
  return [...records.values()];
}

async function boundedJson(fetchImpl, url, deadline) {
  const controller = new AbortController();
  if (Date.now() >= deadline) throw new Error("global registry deadline exceeded");
  const timer = setTimeout(() => controller.abort(), Math.max(1, Math.min(TIMEOUT_MS, deadline - Date.now())));
  try {
    const response = await fetchImpl(url, { redirect: "error", signal: controller.signal });
    if (!response.ok) {
      const error = new Error(`registry returned HTTP ${response.status}`);
      error.status = response.status;
      const retryAfter = Number(response.headers?.get?.("retry-after"));
      if (Number.isFinite(retryAfter) && retryAfter > 0) error.retryAfterSeconds = retryAfter;
      throw error;
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("registry response has no bounded body");
    let size = 0;
    const chunks = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE) {
        await reader.cancel();
        controller.abort();
        throw new Error("registry response exceeds 64 MiB");
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  } finally { clearTimeout(timer); }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** One packument fetch per package name, with bounded retry on 429/5xx/network (#91). 404 and other 4xx are terminal. */
async function fetchPackument(fetchImpl, url, deadline) {
  let lastError;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      return await boundedJson(fetchImpl, url, deadline);
    } catch (error) {
      lastError = error;
      const status = error.status;
      const retryable = status === undefined || status === 429 || status >= 500;
      if (!retryable || attempt === MAX_ATTEMPTS - 1) throw error;
      const wait = error.retryAfterSeconds ? Math.min(error.retryAfterSeconds * 1000, 5000) : 250 * 2 ** attempt;
      if (Date.now() + wait >= deadline) throw error;
      await sleep(wait);
    }
  }
  throw lastError;
}

export async function checkDependencyAge(lockText, { minimumAgeMinutes = 1440, workspaceText = "", npmrcText = "", registry, concurrency, now = () => Date.now(), fetchImpl = fetch } = {}) {
  if (!Number.isInteger(minimumAgeMinutes) || minimumAgeMinutes < 1440) throw new Error("minimum release age must be an integer of at least 1440 minutes");
  if (workspaceText) {
    const configured = parse(workspaceText)?.minimumReleaseAge;
    if (!Number.isSafeInteger(configured) || configured < 1440) {
      throw new Error("workspace minimumReleaseAge must be an integer of at least 1440 minutes");
    }
    minimumAgeMinutes = Math.max(minimumAgeMinutes, configured);
  }
  const registryBase = resolveRegistry({ registry, workspaceText, npmrcText });
  const records = parseLockfile(lockText);
  // Um GET por nome de pacote (#91): o packument inteiro é reutilizado por versão.
  const byName = new Map();
  for (const record of records) {
    if (!byName.has(record.name)) byName.set(record.name, []);
    byName.get(record.name).push(record);
  }
  const names = [...byName.keys()];
  const deadline = Date.now() + GLOBAL_MS;
  const errors = [];
  let index = 0;
  let checked = 0;
  const classify = (error, record) => {
    const message = String(error.message);
    const reason = /^(registry returned HTTP \d+|registry response exceeds 64 MiB|registry response has no bounded body|global registry deadline exceeded|missing, invalid, or integrity-mismatched official release metadata|official publication timestamp is in the future|release is younger than \d+ minutes)$/.test(message)
      ? message : "registry metadata request or parsing failed";
    errors.push({ package: `${record.name}@${record.version}`, reason, lockKeys: record.lockKeys });
  };
  async function worker() {
    while (index < names.length && errors.length < 20) {
      const name = names[index++];
      const group = byName.get(name);
      let metadata;
      try {
        metadata = await fetchPackument(fetchImpl, `${registryBase}/${encodeURIComponent(name)}`, deadline);
      } catch (error) {
        for (const record of group) { checked += 1; classify(error, record); }
        continue;
      }
      for (const record of group) {
        checked += 1;
        try {
          const timestamp = metadata?.time?.[record.version];
          const published = typeof timestamp === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(timestamp) ? Date.parse(timestamp) : NaN;
          if (!Number.isFinite(published) || new Date(published).toISOString() !== timestamp || metadata?.versions?.[record.version]?.dist?.integrity !== record.integrity) {
            throw new Error("missing, invalid, or integrity-mismatched official release metadata");
          }
          const currentTime = now();
          if (published > currentTime) throw new Error("official publication timestamp is in the future");
          if (currentTime - published < minimumAgeMinutes * 60_000) throw new Error(`release is younger than ${minimumAgeMinutes} minutes`);
        } catch (error) {
          classify(error, record);
        }
      }
    }
  }
  const workers = Math.min(resolveConcurrency(concurrency), names.length);
  await Promise.all(Array.from({ length: workers }, worker));
  const truncated = checked < records.length;
  return { ok: errors.length === 0 && !truncated, checked, total: records.length, registry: registryBase, truncated, errors: errors.slice(0, 20) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const jsonReport = argv.includes("--json");
  const file = path.resolve(argv.find((a) => !a.startsWith("--")) || "pnpm-lock.yaml");
  const workspaceText = await fs.readFile(path.join(path.dirname(file), "pnpm-workspace.yaml"), "utf8");
  let npmrcText = "";
  try { npmrcText = await fs.readFile(path.join(path.dirname(file), ".npmrc"), "utf8"); } catch { /* sem .npmrc: registry oficial */ }
  const result = await checkDependencyAge(await fs.readFile(file, "utf8"), { workspaceText, npmrcText });
  console.log(`Dependency age check: ${result.checked}/${result.total} unique packages checked; ${result.errors.length} failures.`);
  if (result.truncated) console.error(`WARNING: check stopped early (error cap/deadline): ${result.checked}/${result.total} checked.`);
  if (jsonReport) {
    const reportPath = path.resolve("dependency-age-report.json");
    await fs.writeFile(reportPath, JSON.stringify(result, null, 2) + "\n", "utf8");
    console.log(`Wrote ${reportPath}`);
  }
  if (!result.ok) { for (const error of result.errors) console.error(`${error.package}: ${error.reason}`); process.exitCode = 1; }
}
