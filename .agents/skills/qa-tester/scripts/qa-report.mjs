#!/usr/bin/env node
// Check a QA ledger, draw labeled before/after images, and print the PR tables.
// Usage: node qa-report.mjs qa.json [--pairs DIR] [--markdown]   (run from the project root; exit 1 while the ledger has gaps)
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SEVERITIES = ["critical", "high", "medium", "low"];
const TEXT = {
  pt: { start: "Início", critical: "crítico", high: "alto", medium: "médio", low: "baixo", bug: "defeito", suggestion: "sugestão", question: "pergunta", before: "Antes", after: "Depois", feature: "Funcionalidade", source: "Onde é prometida", verdict: "Resultado", pass: "funciona", fail: "com defeito", blocked: "não testada", tested: "O que foi testado", fixed: "O que foi corrigido", open: "O que continua aberto", none: "Nada.", steps: "Como ver", test: "Teste", noTest: "Sem teste automático" },
  en: { start: "Start", critical: "critical", high: "high", medium: "medium", low: "low", bug: "bug", suggestion: "suggestion", question: "question", before: "Before", after: "After", feature: "Feature", source: "Promised in", verdict: "Result", pass: "works", fail: "broken", blocked: "not tested", tested: "What was tested", fixed: "What was fixed", open: "What is still open", none: "Nothing.", steps: "How to see it", test: "Test", noTest: "No automated test" },
};
const labels = (lang) => TEXT[String(lang ?? "en").slice(0, 2).toLowerCase()] ?? TEXT.en;
// The passes a tester skips when in a hurry; the ledger must say what each one showed.
const PASSES = ["normal", "invalid", "twice", "reload", "combined"];
const isText = (file) => file.endsWith(".txt");
const PROMPT = /^\s*(?:\$|>|PS[^>\n]*>|[A-Z]:[^>\n]*>) ?\S/;
const COLORS = ["#7d8794", "#ff7b72", "#56d364", "#e3b341", "#79c0ff", "#d2a8ff", "#56d4dd", "#e6edf3"];
const COLOR_CODE = /\u001b\[([\d;]*)m/;

// What stays on screen: no cursor codes or window titles, and a redrawn line keeps only its last version.
function terminalText(raw) {
  return raw.replace(/\r+\n/g, "\n")
    .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, "")
    .replace(/\u001b\[[0-9;?]*[A-Za-ln-z]/g, "")
    .split("\n").map((line) => line.replace(/\r+$/, "").split("\r").at(-1)).join("\n").trimEnd();
}

export function terminalHtml(raw) {
  let color = "";
  let bold = false;
  // split() with a capture group alternates text and color codes.
  return terminalText(raw).split(COLOR_CODE).map((part, i) => {
    if (i % 2 === 0) {
      const style = (color ? `color:${color};` : "") + (bold ? "font-weight:700" : "");
      return part && style ? `<span style="${style}">${escapeHtml(part)}</span>` : escapeHtml(part);
    }
    const codes = part.split(";").map(Number);
    for (let c = 0; c < codes.length; c++) {
      const code = codes[c];
      if (code === 0) { color = ""; bold = false; }
      else if (code === 1) bold = true;
      else if (code === 22) bold = false;
      else if (code === 39) color = "";
      else if (code === 38 && codes[c + 1] === 2) { color = `rgb(${codes.slice(c + 2, c + 5).join(",")})`; c += 4; }
      else if (code === 38 || code === 48) c += codes[c + 1] === 2 ? 4 : 2;
      else if ((code >= 30 && code <= 37) || (code >= 90 && code <= 97)) color = COLORS[code % 10];
    }
    return "";
  }).join("");
}

export function pngSize(buffer) {
  if (buffer.length < 24 || buffer.toString("latin1", 1, 4) !== "PNG") return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function checkPair(finding, dir, seen) {
  const errors = [];
  const shots = {};
  for (const side of ["start", "before", "after"]) {
    const name = finding[side];
    if (!name && side === "start") continue;
    if (!name) { errors.push(`${finding.id}: missing the ${side} capture`); continue; }
    const file = path.resolve(dir, name);
    if (!fs.existsSync(file)) { errors.push(`${finding.id}: ${side} capture not found: ${name}`); continue; }
    const data = fs.readFileSync(file);
    const hash = createHash("sha256").update(data).digest("hex");
    const text = isText(name) ? terminalHtml(data.toString("utf8")) : null;
    shots[side] = { hash, text, size: pngSize(data) };
    if (isText(name) && !PROMPT.test(terminalText(data.toString("utf8")))) errors.push(`${finding.id}: ${side} terminal capture must start with the command typed, as in "$ app list"`);
    if (!isText(name) && !shots[side].size) errors.push(`${finding.id}: ${side} capture must be a PNG or a .txt terminal session`);
    const owner = seen.get(hash);
    // Several findings may begin on the same screen; each still needs its own before and after.
    if (side === "start") continue;
    if (owner && owner !== finding.id) errors.push(`${finding.id}: ${side} capture is the same file as one in ${owner}`);
    seen.set(hash, finding.id);
  }
  const { before, after } = shots;
  if (before && after) {
    if (before.hash === after.hash) errors.push(`${finding.id}: before and after are the same image`);
    else if (before.text !== null && before.text === after.text) errors.push(`${finding.id}: before and after show the same session; was before recorded on the untouched copy?`);
    if (before.size && after.size && before.size.width !== after.size.width) {
      errors.push(`${finding.id}: captures use different widths (${before.size.width} and ${after.size.width})`);
    }
  }
  return errors;
}

export function checkLedger(ledger, dir, repo = process.cwd()) {
  const errors = [];
  const features = ledger.features ?? [];
  const findings = ledger.findings ?? [];
  if (features.length === 0) errors.push("no features: map what the project promises first");
  const ids = new Set();
  for (const { id } of [...features, ...findings]) {
    // The id becomes a file name and an HTML anchor, so keep it plain.
    if (!/^[A-Za-z0-9_-]+$/.test(id ?? "")) errors.push(`invalid id: ${id}`);
    if (ids.has(id)) errors.push(`duplicate id: ${id}`);
    ids.add(id);
  }
  for (const f of features) {
    for (const key of ["name", "source", "charter"]) if (!f[key]) errors.push(`${f.id}: missing ${key}`);
    if (!["pass", "fail", "blocked"].includes(f.status)) errors.push(`${f.id}: status must be pass, fail, or blocked`);
    const untried = PASSES.filter((pass) => !String(f.tried?.[pass] ?? "").trim());
    if (f.status !== "blocked" && untried.length) errors.push(`${f.id}: tried is missing ${untried.join(", ")}: do it in the running app and write what the user sees, or "n/a: why"`);
    if (f.status === "blocked" && !f.note) errors.push(`${f.id}: blocked needs a note with what is missing`);
    const openBugs = findings.filter((b) => b.feature === f.id && b.type === "bug" && b.status === "open");
    if (f.status === "pass" && openBugs.some((b) => SEVERITIES.indexOf(b.severity) < 2)) errors.push(`${f.id}: marked pass with an open critical or high bug`);
    if (f.status === "fail" && openBugs.length === 0) errors.push(`${f.id}: marked fail without an open bug that explains it`);
  }
  const seen = new Map();
  const commits = new Map();
  for (const b of findings) {
    if (!features.some((f) => f.id === b.feature)) errors.push(`${b.id}: unknown feature ${b.feature}`);
    if (!["bug", "suggestion", "question"].includes(b.type)) errors.push(`${b.id}: type must be bug, suggestion, or question`);
    if (!b.title) errors.push(`${b.id}: missing title`);
    if (b.type === "bug") {
      for (const key of ["expected", "actual", "oracle"]) if (!b[key]) errors.push(`${b.id}: missing ${key}`);
      if (!Array.isArray(b.steps) || b.steps.length === 0) errors.push(`${b.id}: missing steps`);
      if (!SEVERITIES.includes(b.severity)) errors.push(`${b.id}: severity must be ${SEVERITIES.join(", ")}`);
    }
    if (b.status === "fixed") {
      if (!b.test && !b.testReason) errors.push(`${b.id}: fixed without a test or a testReason`);
      if (!b.test && SEVERITIES.indexOf(b.severity) < 2 && !/^layout:/i.test(b.testReason ?? "")) errors.push(`${b.id}: a critical or high fix needs a test: move the logic to a function the tests can import (only looks may use testReason "layout: ...")`);
      const testFile = b.test?.match(/[\w@./-]+\.\w+/)?.[0];
      if (b.test && !(testFile && fs.existsSync(path.resolve(repo, testFile)))) errors.push(`${b.id}: test must start with a file of this repository, run from its root; a script kept outside is not a test`);
      if (!b.cause || !b.commit) errors.push(`${b.id}: fixed needs its cause and its commit`);
      const other = commits.get(b.commit);
      if (b.commit && other && other.cause !== b.cause) errors.push(`${b.id}: same commit as ${other.id} but another cause; one commit per cause`);
      if (!other) commits.set(b.commit, b);
      errors.push(...checkPair(b, dir, seen));
    } else if (b.status === "open") {
      if (!b.reason) errors.push(`${b.id}: open needs a reason`);
    } else errors.push(`${b.id}: status must be fixed or open`);
  }
  return errors;
}

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cell = (s) => escapeHtml(s ?? "").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
const bySeverity = (a, b) => (SEVERITIES.indexOf(a.severity) + 1 || 9) - (SEVERITIES.indexOf(b.severity) + 1 || 9);

export function toMarkdown(ledger) {
  const t = labels(ledger.lang);
  const findings = [...(ledger.findings ?? [])].sort(bySeverity);
  const fixed = findings.filter((b) => b.status === "fixed");
  const open = findings.filter((b) => b.status === "open");
  const lines = [`### ${t.tested}`, "", `| ${t.feature} | ${t.source} | ${t.verdict} |`, "|---|---|---|"];
  for (const f of ledger.features) lines.push(`| ${cell(f.name)} | ${cell(f.source)} | ${t[f.status]}${f.note ? `: ${cell(f.note)}` : ""} |`);
  lines.push("", `### ${t.fixed}`, "");
  if (fixed.length === 0) lines.push(t.none, "");
  for (const b of fixed) {
    lines.push(`#### ${b.id} · ${escapeHtml(b.title)}${b.severity ? ` (${t[b.severity]})` : ""}`, "");
    if (b.actual) lines.push(`- **${t.before}:** ${escapeHtml(b.actual)}`, `- **${t.after}:** ${escapeHtml(b.expected)}`);
    if (b.steps?.length) lines.push(`- **${t.steps}:** ${b.steps.map(escapeHtml).join(" → ")}`);
    lines.push(`- **${b.test ? t.test : t.noTest}:** ${escapeHtml(b.test || b.testReason)}`, "", `![${t.before} / ${t.after}: ${escapeHtml(b.title).replace(/[[\]]/g, "")}](IMAGE_URL/${b.id}.png)`, "");
  }
  lines.push(`### ${t.open}`, "");
  if (open.length === 0) lines.push(t.none);
  for (const b of open) lines.push(`- **${b.id}** (${t[b.type]}${b.severity ? `, ${t[b.severity]}` : ""}) ${escapeHtml(b.title)}: ${escapeHtml(b.reason)}`);
  return `${lines.join("\n")}\n`;
}

function shotHtml(finding, side, dir) {
  const file = path.resolve(dir, finding[side]);
  if (isText(file)) {
    return { portrait: false, html: `<div class="term"><i></i><i></i><i></i><pre>${terminalHtml(fs.readFileSync(file, "utf8"))}</pre></div>` };
  }
  const data = fs.readFileSync(file);
  const { width, height } = pngSize(data);
  const box = finding.mark?.[side];
  const [x, y, w, h] = (Array.isArray(box) ? box : []).map(Number);
  const pct = (part, whole) => `${(100 * part) / whole}%`;
  const mark = [x, y, w, h].every(Number.isFinite)
    ? `<b style="left:${pct(x, width)};top:${pct(y, height)};width:${pct(w, width)};height:${pct(h, height)}"></b>` : "";
  return { portrait: height > width, html: `<div class="shot"><div><img src="data:image/png;base64,${data.toString("base64")}">${mark}</div></div>` };
}

export function pairHtml(finding, ledger, dir) {
  const t = labels(ledger.lang);
  const captions = { start: finding.steps?.join(" → "), before: finding.actual, after: finding.expected };
  const sides = Object.keys(captions).filter((side) => finding[side]);
  const shots = sides.map((side) => shotHtml(finding, side, dir));
  // Side by side only for phone captures: desktop screens in one row are unreadable in a PR column.
  const phone = shots.every((shot) => shot.portrait);
  const figures = sides.map((side, i) => `<figure class="${side}"><figcaption><span>${t[side]}</span>${escapeHtml(captions[side] ?? "")}</figcaption>${shots[i].html}</figure>`);
  return `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;background:#fff;color:#16202e;font:20px/1.4 system-ui,sans-serif}
main{width:1080px;padding:32px}h1{font-size:28px;margin:0 0 20px}
.pair{display:grid;gap:10px 28px;grid-template-columns:repeat(${phone ? sides.length : 1},1fr)}
figure{margin:0 0 18px;display:grid;grid-template-rows:subgrid;grid-row:span 2;align-items:start}
figcaption span{display:inline-block;margin-right:10px;padding:2px 12px;border-radius:6px;background:#475467;color:#fff;font-weight:700}
.before figcaption span{background:#b42318}.after figcaption span{background:#18794e}
.shot{border:1px solid #c5ccd6;overflow:hidden}.shot div{position:relative}.shot img{display:block;width:100%}
.shot b{position:absolute;outline:4px solid #475467;outline-offset:5px;border-radius:4px}.before .shot b{outline-color:#b42318}.after .shot b{outline-color:#18794e}
.term{background:#111821;color:#e6edf3;border-radius:10px;padding:14px 18px}.term i{display:inline-block;width:12px;height:12px;border-radius:50%;background:#5b6675;margin-right:7px}
pre{margin:12px 0 0;font:17px/1.45 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
</style><main><h1>${escapeHtml(finding.title)}</h1><div class="pair">${figures.join("")}</div></main>`;
}

// Runs in the page: cut the empty bottom of the screens, at the same height on every side.
function trimEmptyBottom() {
  const images = [...document.querySelectorAll(".shot img")];
  const used = images.map((img) => {
    const { naturalWidth: w, naturalHeight: h } = img;
    const ctx = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d");
    ctx.drawImage(img, 0, 0);
    const px = new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
    let row = h - 1;
    while (row > 0 && px.subarray((row - 1) * w, row * w).every((p, x) => p === px[(h - 1) * w + x])) row--;
    return (row / h) * img.clientHeight;
  });
  const height = Math.max(260, ...used) + 40;
  for (const img of images) if (img.clientHeight > height) img.closest(".shot").style.height = `${height}px`;
}

async function drawPairs(ledger, dir, out) {
  // ESM import ignores NODE_PATH, where global Playwright installs usually live.
  const { chromium } = createRequire(import.meta.url)("playwright");
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 800 }, deviceScaleFactor: 2 });
    for (const finding of ledger.findings.filter((b) => b.status === "fixed")) {
      await page.setContent(pairHtml(finding, ledger, dir));
      await page.evaluate(trimEmptyBottom);
      const file = path.join(out, finding.id + ".png");
      await page.locator("main").screenshot({ path: file });
      console.error("pair:", file);
    }
  } finally {
    await browser.close();
  }
}

async function main(argv) {
  const at = argv.indexOf("--pairs");
  const out = at >= 0 ? argv[at + 1] : null;
  const file = argv.find((a, i) => !a.startsWith("--") && !(at >= 0 && i === at + 1));
  if (!file || (at >= 0 && (!out || out.startsWith("--")))) {
    console.error("usage: qa-report.mjs qa.json [--pairs DIR] [--markdown]");
    return 2;
  }
  const ledger = JSON.parse(fs.readFileSync(file, "utf8"));
  const dir = path.dirname(path.resolve(file));
  const errors = checkLedger(ledger, dir);
  if (errors.length) {
    for (const e of errors) console.error("FAIL", e);
    return 1;
  }
  if (out) await drawPairs(ledger, dir, out);
  if (argv.includes("--markdown")) process.stdout.write(toMarkdown(ledger));
  const count = (s) => ledger.findings.filter((b) => b.status === s).length;
  console.error("OK", ledger.features.length, "features,", count("fixed"), "fixed,", count("open"), "open");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
