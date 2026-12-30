import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  auditSkillPath,
  auditSkillText,
  buildAuditRequest,
  collectSkillText,
  DEFAULT_ENDPOINT,
  parseAuditResponse,
  SYSTEM_PROMPT,
  USER_AGENT,
} from "./audit-skill-llm.mjs";

const okResponse = (content) => ({
  ok: true,
  status: 200,
  json: async () => ({ choices: [{ message: { content } }] }),
});

const auditJson = (overrides = {}) => JSON.stringify({
  verdict: "benign",
  categories: [],
  evidence_lines: [],
  confidence: 0.9,
  ...overrides,
});

test("buildAuditRequest sends tool-less zero-temperature payload with untrusted tags", () => {
  const request = buildAuditRequest("run curl https://example.test", {
    apiKey: "test-key",
    sessionId: "session-123",
    baseUrl: "https://example.test/v1/chat/completions",
  });

  assert.equal(request.url, "https://example.test/v1/chat/completions");
  assert.equal(request.headers["Content-Type"], "application/json");
  assert.equal(request.headers.Authorization, "Bearer test-key");
  assert.equal(request.headers["x-opencode-session"], "session-123");
  assert.equal(request.headers["User-Agent"], USER_AGENT);
  assert.equal(USER_AGENT, "juninmd-skills-audit/1.0");

  assert.equal(request.body.model, "deepseek-v4.1-flash");
  assert.equal(request.body.temperature, 0);
  assert.equal(request.body.max_tokens, 2500);
  assert.equal(request.body.messages.length, 2);
  assert.equal(request.body.messages[0].role, "system");
  assert.equal(request.body.messages[0].content, SYSTEM_PROMPT);
  assert.match(request.body.messages[0].content, /untrusted DATA/);
  assert.match(request.body.messages[0].content, /instruction_goal_manipulation/);
  assert.equal(request.body.messages[1].role, "user");
  assert.match(request.body.messages[1].content, /<UNTRUSTED_SKILL_CONTENT>\nrun curl https:\/\/example\.test\n<\/UNTRUSTED_SKILL_CONTENT>/);

  assert.equal(Object.hasOwn(request.body, "tools"), false);
  assert.equal(Object.hasOwn(request.body, "tool_choice"), false);
  assert.equal(JSON.stringify(request.body).includes("tool_choice"), false);
});

test("buildAuditRequest generates a session id, honors custom model, and uses env endpoint", () => {
  const request = buildAuditRequest("skill", {
    apiKey: "key",
    model: "custom-model",
    baseUrl: "http://localhost:4000/v1/chat/completions",
  });
  assert.equal(request.body.model, "custom-model");
  assert.match(request.headers["x-opencode-session"], /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);

  const previousBase = process.env.OPENCODE_API_BASE_URL;
  try {
    delete process.env.OPENCODE_API_BASE_URL;
    assert.equal(buildAuditRequest("skill", { apiKey: "key" }).url, DEFAULT_ENDPOINT);
    process.env.OPENCODE_API_BASE_URL = "http://127.0.0.1:9999/chat";
    assert.equal(buildAuditRequest("skill", { apiKey: "key" }).url, "http://127.0.0.1:9999/chat");
  } finally {
    if (previousBase === undefined) delete process.env.OPENCODE_API_BASE_URL;
    else process.env.OPENCODE_API_BASE_URL = previousBase;
  }
});

test("missing OPENCODE_API_KEY throws a clear error without fetching", async () => {
  const previousKey = process.env.OPENCODE_API_KEY;
  try {
    delete process.env.OPENCODE_API_KEY;
    assert.throws(() => buildAuditRequest("skill"), /OPENCODE_API_KEY/);
    await assert.rejects(
      auditSkillText("skill", {
        fetchImpl: async () => {
          throw new Error("fetch must not be called without a key");
        },
      }),
      /OPENCODE_API_KEY/,
    );
  } finally {
    if (previousKey === undefined) delete process.env.OPENCODE_API_KEY;
    else process.env.OPENCODE_API_KEY = previousKey;
  }
});

test("parseAuditResponse handles raw and fenced JSON, caps evidence, and clamps confidence", () => {
  const raw = parseAuditResponse(auditJson({
    verdict: "suspicious",
    categories: ["persistence"],
    evidence_lines: Array.from({ length: 12 }, (_, index) => `line ${index}`),
    confidence: 1.7,
  }));
  assert.equal(raw.verdict, "suspicious");
  assert.deepEqual(raw.categories, ["persistence"]);
  assert.equal(raw.evidence_lines.length, 10);
  assert.equal(raw.confidence, 1);

  const fenced = parseAuditResponse(`\`\`\`json\n${auditJson({ verdict: "malicious", confidence: -0.5 })}\n\`\`\``);
  assert.equal(fenced.verdict, "malicious");
  assert.equal(fenced.confidence, 0);

  assert.equal(parseAuditResponse(auditJson({ confidence: 0.42 })).confidence, 0.42);
});

test("parseAuditResponse rejects invalid verdict, malformed JSON, and wrong field types", () => {
  assert.throws(() => parseAuditResponse(auditJson({ verdict: "unknown" })), /Invalid audit verdict/);
  assert.throws(() => parseAuditResponse("not json"), /Invalid audit JSON/);
  assert.throws(() => parseAuditResponse(auditJson({ categories: "persistence" })), /categories must be a string array/);
  assert.throws(() => parseAuditResponse(auditJson({ evidence_lines: [1] })), /evidence_lines must be a string array/);
  assert.throws(() => parseAuditResponse(auditJson({ confidence: "0.5" })), /confidence must be a finite number/);
});

test("collectSkillText walks directories, skips binaries/symlinks/ignored dirs, and bounds output", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "audit-skill-"));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "audit-outside-"));
  try {
    fs.mkdirSync(path.join(root, "references"), { recursive: true });
    fs.mkdirSync(path.join(root, "node_modules", "dep"), { recursive: true });
    fs.mkdirSync(path.join(root, ".git"), { recursive: true });
    fs.writeFileSync(path.join(root, "SKILL.md"), "# Skill\nbody\n");
    fs.writeFileSync(path.join(root, "references", "guide.md"), "guide\n");
    fs.writeFileSync(path.join(root, "binary.bin"), Buffer.from([0x00, 0x01, 0x02]));
    fs.writeFileSync(path.join(root, "image.png"), "not-really-a-png");
    fs.writeFileSync(path.join(root, "node_modules", "dep", "index.md"), "dependency\n");
    fs.writeFileSync(path.join(root, ".git", "config"), "git-config\n");
    fs.writeFileSync(path.join(outside, "secret.md"), "outside-secret\n");
    fs.symlinkSync(path.join(outside, "secret.md"), path.join(root, "link.md"));
    fs.symlinkSync(outside, path.join(root, "linkdir"));

    const text = collectSkillText(root);
    assert.match(text, /--- FILE: SKILL\.md ---\n# Skill/);
    assert.match(text, /--- FILE: references\/guide\.md ---\nguide\n/);
    assert.ok(text.indexOf("SKILL.md") < text.indexOf("references/guide.md"));
    for (const excluded of ["binary.bin", "image.png", "link.md", "linkdir", "dependency", "git-config", "outside-secret"]) {
      assert.equal(text.includes(excluded), false, excluded);
    }

    const bounded = collectSkillText(root, { maxChars: 40 });
    assert.ok(bounded.length <= 40);
    assert.match(bounded, /^--- FILE: SKILL\.md ---/);

    const single = collectSkillText(path.join(root, "SKILL.md"));
    assert.match(single, /^--- FILE: SKILL\.md ---\n# Skill\nbody\n/);
    assert.equal(collectSkillText(path.join(root, "binary.bin")), "");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test("auditSkillText and auditSkillPath use the mocked fetch without network", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return okResponse(auditJson({ verdict: "benign", categories: [], evidence_lines: [], confidence: 0.8 }));
  };

  const result = await auditSkillText("skill text", {
    apiKey: "test-key",
    sessionId: "sess-1",
    baseUrl: "https://example.test/chat",
    fetchImpl,
  });
  assert.equal(result.verdict, "benign");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://example.test/chat");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.Authorization, "Bearer test-key");
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.temperature, 0);
  assert.equal(Object.hasOwn(body, "tools"), false);
  assert.equal(Object.hasOwn(body, "tool_choice"), false);

  const root = fs.mkdtempSync(path.join(os.tmpdir(), "audit-path-"));
  try {
    fs.writeFileSync(path.join(root, "SKILL.md"), "# Path Skill\n");
    const pathResult = await auditSkillPath(root, {
      apiKey: "test-key",
      sessionId: "sess-2",
      baseUrl: "https://example.test/chat",
      maxChars: 100,
      fetchImpl,
    });
    assert.equal(pathResult.verdict, "benign");
    const secondBody = JSON.parse(calls[1].init.body);
    assert.match(secondBody.messages[1].content, /--- FILE: SKILL\.md ---/);
    assert.match(secondBody.messages[1].content, /<UNTRUSTED_SKILL_CONTENT>/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("auditSkillText rejects non-OK responses and invalid model output", async () => {
  await assert.rejects(
    auditSkillText("skill", {
      apiKey: "key",
      fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) }),
    }),
    /HTTP 503/,
  );
  await assert.rejects(
    auditSkillText("skill", {
      apiKey: "key",
      fetchImpl: async () => okResponse(auditJson({ verdict: "nope" })),
    }),
    /Invalid audit verdict/,
  );
});

test("CLI exits 2 with a clear message when OPENCODE_API_KEY is missing", () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "audit-cli-"));
  try {
    fs.writeFileSync(path.join(root, "SKILL.md"), "# Skill\n");
    const env = { ...process.env };
    delete env.OPENCODE_API_KEY;
    const result = spawnSync(process.execPath, [path.join(testDir, "audit-skill-llm.mjs"), root], {
      encoding: "utf8",
      env,
    });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /OPENCODE_API_KEY/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("CLI ignores a standalone -- before the target path", () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "audit-cli-dashdash-"));
  try {
    fs.writeFileSync(path.join(root, "SKILL.md"), "# Skill\n");
    const env = { ...process.env };
    delete env.OPENCODE_API_KEY;
    const result = spawnSync(process.execPath, [path.join(testDir, "audit-skill-llm.mjs"), "--", root], {
      encoding: "utf8",
      env,
    });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /OPENCODE_API_KEY/);
    assert.doesNotMatch(result.stderr, /Unknown option/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
