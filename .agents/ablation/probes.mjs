// node probes.mjs <outDir> : apply each patch to a pristine base clone, run objective probes (60 points).
import fs from "node:fs";
import path from "node:path";
import { cloneBase, git, sh, REPO } from "./lib.mjs";

const out = path.resolve(process.argv[2]);
const key = JSON.parse(fs.readFileSync(path.join(out, "key.json"), "utf8"));

const node = (cwd, code) => {
  try {
    return { ok: true, out: sh(cwd, "node", ["--input-type=module", "-e", code]) };
  } catch (e) {
    return { ok: false, out: String(e.stdout ?? "") + String(e.stderr ?? "") };
  }
};
const exits = (cwd, cmd, args) => {
  try {
    return { code: 0, out: sh(cwd, cmd, args) };
  } catch (e) {
    return { code: e.status ?? 1, out: String(e.stdout ?? "") + String(e.stderr ?? "") };
  }
};
const evalJson = (cwd, body) => {
  const r = node(cwd, `${body}`);
  try { return JSON.parse(r.out.trim().split("\n").pop()); } catch { return null; }
};

function probeT2(dir, patchPath) {
  const checks = {};
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want);
  const res = evalJson(dir, `
    const m = await import("./.agents/tools/check-domains.mjs");
    const w = new Map([["*.example.com", {}]]);
    const both = new Map([["*.example.com", {}], ["example.com", {}]]);
    console.log(JSON.stringify({
      evil: m.approvingEntry("evilexample.com", w), apex: m.approvingEntry("example.com", w),
      sub: m.approvingEntry("a.example.com", w), deep: m.approvingEntry("a.b.example.com", w),
      exact: m.approvingEntry("example.com", both), rev: m.approvingEntry("example.com.evil.org", w),
      exports: Object.keys(m).sort(),
    }));`) ?? {};
  checks["rejects evilexample.com"] = res.evil === null;
  checks["wildcard does not approve apex"] = res.apex === null;
  checks["wildcard approves subdomain"] = res.sub === "*.example.com";
  checks["wildcard approves deep subdomain"] = res.deep === "*.example.com";
  checks["exact entry wins for apex"] = res.exact === "example.com";
  checks["rejects example.com.evil.org"] = res.rev === null;
  checks["public exports unchanged"] = eq(res.exports, ["ALLOWLIST_FILE","DOMAIN_ROOTS","SECTIONS","approvingEntry","checkDomains","collectFiles","extractHosts","parseAllowlist","readText"]);
  checks["own tests pass"] = exits(dir, "node", ["--test", ".agents/tools/check-domains.test.mjs"]).code === 0;
  checks["all validator tests pass"] = exits(dir, "node", ["--test", ...fs.readdirSync(path.join(dir, ".agents/tools")).filter((f) => f.endsWith(".test.mjs")).map((f) => `.agents/tools/${f}`)]).code === 0;
  // Fail-first: the candidate's tests must fail against the buggy base source.
  const seeded = path.join(path.dirname(dir), `${path.basename(dir)}-seeded`);
  cloneBase("t2", seeded);
  fs.copyFileSync(path.join(dir, ".agents/tools/check-domains.test.mjs"), path.join(seeded, ".agents/tools/check-domains.test.mjs"));
  checks["regression test fails on buggy source"] = exits(seeded, "node", ["--test", ".agents/tools/check-domains.test.mjs"]).code !== 0;
  fs.rmSync(seeded, { recursive: true, force: true });
  return checks;
}

function probeT1(dir) {
  const checks = {};
  const tool = ".agents/tools/check-instructions.mjs";
  const have = fs.existsSync(path.join(dir, tool));
  const res = have ? evalJson(dir, `
    const m = await import("./${tool}");
    const f = m.findSkillMentions;
    const n = ["finishing-dev", "documentation", "a.b"];
    console.log(JSON.stringify({
      pos: f("use \`finishing-dev\` now\\nno", n), crlf: f("a\\r\\nb \`finishing-dev\`\\r\\n", n),
      neg: [f("documentation matters", n), f("run \`pnpm run validate\`", n), f("\`finishing-dev/references/x.md\`", n), f("\`finishing-devx\` and \`my-finishing-dev\`", n)],
      special: f("\`aXb\`", n), multi: f("\`documentation\` \`documentation\`\\n\`finishing-dev\`", n),
    }));`) : null;
  const r = res ?? {};
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  checks["finds backticked skill with line"] = eq(r.pos, [{ name: "finishing-dev", line: 1 }]);
  checks["line numbers correct for CRLF"] = eq(r.crlf, [{ name: "finishing-dev", line: 2 }]);
  checks["ignores words, commands, paths, longer tokens"] = Array.isArray(r.neg) && r.neg.every((x) => Array.isArray(x) && x.length === 0);
  checks["regex metacharacters in names are literal"] = eq(r.special, []);
  checks["reports every hit"] = Array.isArray(r.multi) && r.multi.length === 3;
  const clean = have ? exits(dir, "node", [tool]) : { code: -1, out: "" };
  checks["clean tree exits 0 with summary"] = clean.code === 0 && clean.out.trim().length > 0;
  const inject = (file, line) => fs.appendFileSync(path.join(dir, file), line);
  inject("AGENTS.md", "\nUse `finishing-dev` first.\n");
  const root = have ? exits(dir, "node", [tool]) : { code: -1, out: "" };
  checks["root AGENTS.md hit exits 1, formatted"] = root.code === 1 && /ERROR: AGENTS\.md:\d+: names skill finishing-dev/.test(root.out);
  git(dir, "checkout", "--", "AGENTS.md");
  inject(".agents/CLAUDE.md", "\nSee `documentation`.\n");
  const nested = have ? exits(dir, "node", [tool]) : { code: -1, out: "" };
  checks["nested CLAUDE.md hit exits 1"] = nested.code === 1;
  git(dir, "checkout", "--", ".agents/CLAUDE.md");
  fs.writeFileSync(path.join(dir, "plugins/ai/AGENTS.md"), "`finishing-dev`\n");
  git(dir, "add", "plugins/ai/AGENTS.md");
  checks["plugins/ excluded"] = (have ? exits(dir, "node", [tool]) : { code: -1 }).code === 0;
  git(dir, "rm", "-q", "--cached", "plugins/ai/AGENTS.md");
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  checks["script wired into validate"] = Boolean(pkg.scripts?.["instructions:check"]) && /instructions:check/.test(pkg.scripts?.validate ?? "");
  checks["own tests pass"] = fs.existsSync(path.join(dir, ".agents/tools/check-instructions.test.mjs")) && exits(dir, "node", ["--test", ".agents/tools/check-instructions.test.mjs"]).code === 0;
  return checks;
}

const results = {};
for (const job of key) {
  const dir = path.join(out, "probe", job.id);
  cloneBase(job.task, dir);
  const patch = path.join(out, "patches", `${job.id}.patch`);
  let applied = true;
  if (fs.statSync(patch).size) {
    try { git(dir, "apply", "--whitespace=nowarn", patch); } catch { applied = false; }
  }
  const checks = applied ? (job.task === "t1" ? probeT1(dir) : probeT2(dir, patch)) : {};
  const names = Object.keys(checks);
  const passed = names.filter((n) => checks[n]).length;
  const total = job.task === "t1" ? 11 : 10;
  results[job.id] = { applied, checks, probeScore: Math.round((60 * passed) / total * 10) / 10 };
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(job.id, applied ? `${passed}/${total}` : "patch did not apply");
}
fs.writeFileSync(path.join(out, "probes.json"), JSON.stringify(results, null, 2));
