import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  auditExtension,
  ExtensionInputError,
  formatFindings,
  main,
  parseArgs,
} from "../skills/browser-extension/scripts/check-extension.mjs";

function fixture(t, manifest, files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "extension-guard-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, "manifest.json"), JSON.stringify(manifest, null, 2));
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(root, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  return root;
}

const minimal = {
  manifest_version: 3,
  name: "sample-extension",
  version: "1.0.0",
  action: { default_popup: "popup.html" },
  background: { service_worker: "service-worker.js" },
  content_scripts: [{ matches: ["https://example.com/*"], js: ["content.js"] }],
};

function run(args, io = {}) {
  const lines = [];
  const errs = [];
  const code = main(args, { log: (line) => lines.push(line), error: (line) => errs.push(line), ...io });
  return { code, out: lines.join("\n"), err: errs.join("\n") };
}

test("a minimal least-privilege extension passes with no findings", (t) => {
  const root = fixture(t, minimal, {
    "popup.html": "<!doctype html><script src=\"popup.js\"></script>",
    "popup.js": "document.addEventListener('click', () => runtime.sendMessage({ type: 'ping' }));",
    "service-worker.js": "chrome.runtime.onMessage.addListener((msg) => { if (msg.type === 'ping') return Promise.resolve({ ok: true }); });",
    "content.js": "const text = new DOMParser().parseFromString('<b>safe</b>', 'text/html').body.textContent; document.title = text;",
  });
  const report = auditExtension(root);
  assert.deepEqual(report.findings, []);
  assert.equal(report.filesScanned, 4);
  const { code, out } = run([root]);
  assert.equal(code, 0);
  assert.match(out, /PASS  no findings across 4 scanned file\(s\)/);
});

test("broad host permissions, risky permissions, and broad content matches warn but only fail under --strict", (t) => {
  const root = fixture(t, {
    ...minimal,
    permissions: ["debugger", "storage"],
    host_permissions: ["<all_urls>", "https://example.com/*"],
    content_scripts: [{ matches: ["*://*/*"], js: ["content.js"] }],
    web_accessible_resources: [{ resources: ["assets/*"], matches: ["<all_urls>"] }],
  }, { "popup.html": "", "service-worker.js": "", "content.js": "" });

  const report = auditExtension(root);
  assert.equal(report.errors.length, 0);
  const codes = report.warnings.map((warning) => warning.code);
  assert.ok(codes.includes("risky-permission"));
  assert.ok(codes.includes("broad-host-permission"));
  assert.ok(codes.includes("broad-content-match"));
  assert.equal(codes.filter((code) => code === "web-accessible-wildcard").length, 2);

  assert.equal(run([root]).code, 0);
  assert.equal(run([root, "--strict"]).code, 1);
  const json = run([root, "--json"]);
  assert.equal(json.code, 0);
  const parsed = JSON.parse(json.out);
  assert.equal(parsed.errors, 0);
  assert.equal(parsed.warnings, report.warnings.length);
  assert.equal(parsed.findings[0].severity, "warning");
});

test("missing referenced files and escaping paths are errors", (t) => {
  const root = fixture(t, {
    ...minimal,
    action: { default_popup: "missing.html" },
    options_page: "../outside.html",
    content_scripts: [{ matches: ["https://example.com/*"], js: ["content.js"], css: ["missing.css"] }],
  }, { "service-worker.js": "" });

  const report = auditExtension(root);
  const messages = report.findings.map((finding) => `${finding.code}:${finding.message}`).join("\n");
  assert.match(messages, /missing-file:action\.default_popup references missing file 'missing\.html'/);
  assert.match(messages, /manifest-path-escape:options_page '\.\.\/outside\.html' escapes/);
  assert.match(messages, /content_scripts\[0\]\.js\[0\] references missing file 'content\.js'/);
  assert.match(messages, /content_scripts\[0\]\.css\[0\] references missing file 'missing\.css'/);
  assert.equal(run([root]).code, 1);
});

test("CSP findings flag unsafe eval, unsafe inline, and remote script origins", (t) => {
  const root = fixture(t, {
    ...minimal,
    content_security_policy: {
      extension_pages: "script-src 'self' 'unsafe-eval' https://cdn.example.com; object-src 'self'",
    },
  }, { "popup.html": "", "service-worker.js": "", "content.js": "" });
  const report = auditExtension(root);
  const codes = report.errors.map((finding) => finding.code);
  assert.ok(codes.includes("csp-unsafe-eval"));
  assert.ok(codes.includes("csp-remote-script"));

  const inlineRoot = fixture(t, {
    ...minimal,
    content_security_policy: { extension_pages: "default-src 'self' 'unsafe-inline'" },
  }, { "popup.html": "", "service-worker.js": "", "content.js": "" });
  assert.ok(auditExtension(inlineRoot).errors.some((finding) => finding.code === "csp-unsafe-inline"));
});

test("source scanning catches dynamic code, remote scripts, and inline handlers while ignoring comments", (t) => {
  const root = fixture(t, minimal, {
    "popup.html": "<script>alert(1)</script><button onclick=\"go()\">go</button><script src=\"https://cdn.example.com/a.js\"></script>",
    "service-worker.js": "// eval('ignored')\n/* new Function('ignored') */\nconst label = 'eval( is text';\neval('alert(1)');\nconst fn = new Function('return 1');\nimportScripts('https://cdn.example.com/worker.js');",
    "content.js": "const url = 'https://example.com/docs'; document.body.textContent = url;",
  });
  const report = auditExtension(root);
  const found = report.findings.filter((finding) => finding.severity === "error");
  assert.equal(found.filter((finding) => finding.code === "dynamic-code").length, 2);
  assert.equal(found.filter((finding) => finding.code === "inline-script").length, 2);
  assert.equal(found.filter((finding) => finding.code === "remote-script").length, 1);
  assert.equal(found.filter((finding) => finding.code === "remote-code").length, 1);
  assert.ok(found.every((finding) => finding.message !== "remote script 'https://example.com/docs'"));
  assert.ok(found.some((finding) => finding.file === "service-worker.js" && finding.line === 4));
});

test("Manifest V2, missing required fields, and malformed input are rejected", (t) => {
  const v2 = fixture(t, { manifest_version: 2, name: "old", version: "1.0", background: { scripts: ["bg.js"] } }, { "bg.js": "" });
  const report = auditExtension(v2);
  assert.ok(report.errors.some((finding) => finding.code === "manifest-v3" && /manifest_version/.test(finding.message)));
  assert.ok(report.errors.some((finding) => /background\.scripts/.test(finding.message)));

  const empty = fixture(t, { manifest_version: 3 });
  const emptyCodes = auditExtension(empty).errors.map((finding) => finding.message).join("\n");
  assert.match(emptyCodes, /name must be a non-empty string/);
  assert.match(emptyCodes, /version must be a non-empty string/);

  const broken = fs.mkdtempSync(path.join(os.tmpdir(), "extension-broken-"));
  t.after(() => fs.rmSync(broken, { recursive: true, force: true }));
  assert.throws(() => auditExtension(broken), ExtensionInputError);
  fs.writeFileSync(path.join(broken, "manifest.json"), "{not json");
  assert.throws(() => auditExtension(broken), /not valid JSON/);
  assert.equal(run([broken]).code, 2);
  assert.equal(run([path.join(broken, "missing")]).code, 2);
});

test("usage errors and help return the documented codes", () => {
  assert.deepEqual(parseArgs(["/tmp/ext", "--strict"]), { directory: "/tmp/ext", json: false, strict: true, help: false });
  assert.match(parseArgs(["--nope"]).error, /unknown option/);
  assert.match(parseArgs(["a", "b"]).error, /at most one/);
  assert.equal(run(["--help"]).code, 0);
  assert.equal(run(["--bad"]).code, 2);
  assert.match(run(["--bad"]).err, /Usage:/);
  assert.match(formatFindings({ findings: [], filesScanned: 2, errors: [], warnings: [] }), /PASS/);
});
