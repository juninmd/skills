import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { pairHtml, terminalHtml } from "../skills/qa-tester/scripts/qa-pairs.mjs";
import { checkCommits } from "../skills/qa-tester/scripts/qa-commits.mjs";
import { checkLedger, toMarkdown } from "../skills/qa-tester/scripts/qa-report.mjs";

const script = fileURLToPath(new URL("../skills/qa-tester/scripts/qa-report.mjs", import.meta.url));

// Only the PNG header matters to the checks; the tail byte makes each file unique.
function png(width, height, tail) {
  const b = Buffer.alloc(25, tail);
  b.write("\x89PNG\r\n\x1a\n", 0, "latin1");
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(height, 20);
  return b;
}

function setup(t, change = () => {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qa report-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "before.png"), png(390, 844, 1));
  fs.writeFileSync(path.join(dir, "after.png"), png(390, 844, 2));
  fs.writeFileSync(path.join(dir, "a.test.js"), "");
  const ledger = {
    app: "Agenda",
    lang: "pt-BR",
    services: {},
    features: [{ id: "F1", name: "Remarcar", source: "README.md:6", charter: "Explorar", status: "pass", tried: { normal: "salvou", invalid: "recusou", twice: "um só", reload: "continua", combined: "com filtro, certo", fails: "avisa e guarda o texto" } }],
    findings: [{
      id: "B1", type: "bug", feature: "F1", severity: "high", status: "fixed", title: "Dia errado",
      steps: ["Abra", "Remarque"], expected: "terça", actual: "segunda", oracle: "README.md:6",
      test: "a.test.js: keeps the day", red: "expected terça", cause: "fuso ignorado", commit: "abc1234", before: "before.png", after: "after.png",
    }],
    final: { checks: ["npm test: 3 pass"], sweep: "usei tudo de novo" },
  };
  change(ledger, dir);
  return { dir, ledger, errors: checkLedger(ledger, dir, dir).join("\n") };
}

test("a complete ledger passes", (t) => {
  assert.equal(setup(t).errors, "");
});

test("an empty map fails: untested features cannot read as a clean product", (t) => {
  assert.match(setup(t, (l) => { l.features = []; l.findings = []; }).errors, /no features/);
});

test("a fix without proof fails: no before capture, or no test", (t) => {
  assert.match(setup(t, (l) => { delete l.findings[0].before; }).errors, /missing the before capture/);
  assert.match(setup(t, (l) => { delete l.findings[0].test; }).errors, /without a test/);
});

test("a pass nobody ran is a gap, so the second click cannot be forgotten", (t) => {
  assert.match(setup(t, (l) => { delete l.features[0].tried.twice; }).errors, /tried is missing twice:/);
  assert.match(setup(t, (l) => { l.features[0].tried.reload = "Não rodado no navegador; pelo código, funciona"; }).errors, /tried is missing reload:/);
  assert.match(setup(t, (l) => { delete l.features[0].tried; }).errors, /missing normal, invalid, twice, reload, combined, fails/);
  assert.equal(setup(t, (l) => { l.findings = []; Object.assign(l.features[0], { status: "blocked", note: "sem chave", tried: undefined }); }).errors, "");
});

test("one commit cannot hide fixes with different causes", (t) => {
  const twin = (cause) => (l, d) => {
    fs.writeFileSync(path.join(d, "b2.png"), png(390, 844, 4));
    fs.writeFileSync(path.join(d, "a2.png"), png(390, 844, 5));
    l.findings.push({ ...l.findings[0], id: "B2", cause, before: "b2.png", after: "a2.png" });
  };
  assert.match(setup(t, twin("outra")).errors, /B2: same commit as B1 but another cause/);
  assert.equal(setup(t, twin("fuso ignorado")).errors, "");
  assert.match(setup(t, (l) => { delete l.findings[0].commit; }).errors, /needs its cause and its commit/);
});

test("an untested fix is refused when serious and said out loud otherwise", (t) => {
  const untested = (severity, testReason = "só visual") => (l) => { delete l.findings[0].test; Object.assign(l.findings[0], { severity, testReason }); };
  assert.match(setup(t, untested("critical")).errors, /needs a test/);
  assert.match(setup(t, untested("high", "sem runner de navegador")).errors, /needs a test/);
  assert.equal(setup(t, untested("high", "screen: a tabela media 876 px, agora 390 px")).errors, "");
  const { ledger, errors } = setup(t, untested("low"));
  assert.equal(errors, "");
  assert.match(toMarkdown(ledger), /\*\*Sem teste automático:\*\* só visual/);
});

test("a script outside the repository does not pass for a regression test", (t) => {
  const named = (name) => (l) => { l.findings[0].test = name; };
  assert.match(setup(t, named("Playwright (qa/captures.cjs, fora do repositório)")).errors, /test must start with a file of this repository/);
  assert.match(setup(t, named("verificado à mão")).errors, /test must start with a file/);
});

test("two recordings of the same screen prove nothing, whatever their line endings", (t) => {
  const { errors } = setup(t, (l, d) => {
    fs.writeFileSync(path.join(d, "b.txt"), "$ app list\nok\r\n");
    fs.writeFileSync(path.join(d, "a.txt"), "$ app list\nok\n");
    Object.assign(l.findings[0], { before: "b.txt", after: "a.txt" });
  });
  assert.match(errors, /show the same session/);
});

test("the same image on both sides fails: it proves nothing changed", (t) => {
  assert.match(setup(t, (l) => { l.findings[0].after = "before.png"; }).errors, /same image/);
});

test("one capture cannot prove two findings", (t) => {
  const { errors } = setup(t, (l) => l.findings.push({ ...l.findings[0], id: "B2" }));
  assert.match(errors, /B2: before capture is the same file as one in B1/);
});

test("captures from different viewports fail: the reader could not compare them", (t) => {
  const { errors } = setup(t, (l, dir) => fs.writeFileSync(path.join(dir, "after.png"), png(1280, 800, 2)));
  assert.match(errors, /different widths \(390 and 1280\)/);
});

test("a feature cannot pass while a high bug stays open, nor fail without one", (t) => {
  const open = (l) => { Object.assign(l.findings[0], { status: "open", reason: "precisa de decisão" }); };
  assert.match(setup(t, open).errors, /marked pass with an open critical or high bug/);
  assert.match(setup(t, (l) => { l.features[0].status = "fail"; }).errors, /marked fail without an open bug/);
  assert.equal(setup(t, (l) => { open(l); l.features[0].status = "fail"; }).errors, "");
});

test("an open finding or a blocked feature must say why", (t) => {
  assert.match(setup(t, (l) => { l.findings[0].status = "open"; }).errors, /open needs a reason/);
  assert.match(setup(t, (l) => { l.features[0].status = "blocked"; }).errors, /blocked needs a note/);
});

test("an open bug without its image fails: the owner decides by looking", (t) => {
  const open = (l) => { Object.assign(l.findings[0], { status: "open", severity: "low", reason: "decisão do dono", after: undefined }); };
  assert.match(setup(t, (l) => { open(l); delete l.findings[0].before; }).errors, /B1: missing the before capture/);
  const { ledger, dir, errors } = setup(t, open);
  assert.equal(errors, "");
  assert.match(toMarkdown(ledger), /!\[Como está hoje: Dia errado\]\(IMAGE_URL\/B1\.png\)/);
  const html = pairHtml(ledger.findings[0], ledger, dir);
  assert.match(html, /Como está hoje/);
  assert.doesNotMatch(html, />Depois</);
});

test("a suggestion must say what the user gains, and nothing else", (t) => {
  const idea = (extra) => (l) => l.findings.push({ id: "S1", type: "suggestion", feature: "F1", title: "Desfazer", ...extra });
  assert.match(setup(t, idea({ reason: "decisão do dono" })).errors, /S1: a suggestion needs gain/);
  const { ledger, errors } = setup(t, idea({ gain: "volta com um toque" }));
  assert.equal(errors, "");
  assert.match(toMarkdown(ledger), /\(sugestão\) Desfazer: volta com um toque/);
});

test("a fix needs the failing run of its test and the final check", (t) => {
  assert.match(setup(t, (l) => { delete l.findings[0].red; }).errors, /B1: red is missing/);
  assert.match(setup(t, (l) => { l.findings[0].red = "TypeError: l.logout is not a function"; }).errors, /because the code did not exist/);
  assert.equal(setup(t, (l) => { l.findings[0].red = "TypeError: name?.trim is not a function"; }).errors, "");
  assert.match(setup(t, (l) => { delete l.final; }).errors, /final is missing/);
  assert.equal(setup(t, (l) => { delete l.final; l.findings = []; }).errors, "");
});

test("the report opens with the totals and shows how each feature was tried", (t) => {
  const md = toMarkdown(setup(t).ledger);
  assert.match(md, /^\*\*1\*\* funcionalidades testadas · \*\*1\*\* correções \(1 com teste automático\) · \*\*0\*\* defeitos em aberto/);
  assert.match(md, /duas vezes: um só/);
  assert.match(md, /npm test: 3 pass/);
});

test("every way a service can fail has to be seen, and the report says a stand-in was used", (t) => {
  const seen = Object.fromEntries(["slow", "hang", "reset", "lost", "500", "429", "html", "empty"].map((mode) => [mode, "avisou"]));
  const { ledger, errors } = setup(t, (l) => { l.services = { pagamento: seen }; });
  assert.equal(errors, "");
  assert.match(toMarkdown(ledger), /o serviço real não foi usado[\s\S]*\*\*pagamento\*\*\n[\s\S]*nunca responde: avisou/);
  assert.match(setup(t, (l) => { l.services = { pagamento: { ...seen, html: "" } }; }).errors, /services\.pagamento is missing html:/);
  assert.match(setup(t, (l) => { delete l.services; }).errors, /services is missing/);
});

test("a bug cannot be left for a later pull request: only a decision of the owner keeps it open", (t) => {
  const open = (reason) => setup(t, (l) => { l.features[0].status = "fail"; Object.assign(l.findings[0], { status: "open", reason }); delete l.findings[0].after; }).errors;
  assert.match(open("Fica para o próximo PR"), /"later" is not a reason/);
  assert.equal(open("O dono precisa escolher entre avisar e bloquear"), "");
});

test("excuses are gaps: an n/a or a block that only says nobody tried", (t) => {
  assert.match(setup(t, (l) => { l.features[0].tried.fails = "n/a: a queda não foi testada nesta sessão"; }).errors, /tried is missing fails:/);
  assert.match(setup(t, (l) => { l.findings = []; Object.assign(l.features[0], { status: "blocked", note: "não exercitado: sem roteiro de teclado" }); }).errors, /blocked is for what cannot be tried here/);
  assert.equal(setup(t, (l) => { l.features[0].tried.invalid = "n/a: a tela não recebe texto"; }).errors, "");
});

test("an id that could escape the output folder is rejected", (t) => {
  assert.match(setup(t, (l) => { l.findings[0].id = "../../x"; }).errors, /invalid id/);
});

test("the report speaks the project's language and lists worse bugs first", (t) => {
  const { ledger } = setup(t, (l) => l.findings.unshift({ ...l.findings[0], id: "B0", severity: "low", title: "a|b <img>" }));
  const md = toMarkdown(ledger);
  assert.match(md, /O que foi corrigido/);
  assert.ok(md.indexOf("#### B1") < md.indexOf("#### B0"));
  assert.doesNotMatch(md, /<img>/);
});

test("severity and type are translated, so the owner reads one language", (t) => {
  const { ledger } = setup(t, (l) => l.findings.push({ id: "S1", type: "suggestion", feature: "F1", title: "Desfazer", status: "open", reason: "decisão do dono" }));
  const md = toMarkdown(ledger);
  assert.match(md, /Dia errado \(alto\)/);
  assert.match(md, /\(sugestão\) Desfazer/);
});

test("two findings may share the starting screen, but the pair shows it first", (t) => {
  const { ledger, dir, errors } = setup(t, (l, d) => {
    fs.writeFileSync(path.join(d, "start.png"), png(390, 844, 3));
    fs.writeFileSync(path.join(d, "b2.png"), png(390, 844, 4));
    fs.writeFileSync(path.join(d, "a2.png"), png(390, 844, 5));
    l.findings[0].start = "start.png";
    l.findings.push({ ...l.findings[0], id: "B2", before: "b2.png", after: "a2.png" });
  });
  assert.equal(errors, "");
  const html = pairHtml(ledger.findings[0], ledger, dir);
  assert.ok(html.indexOf("Início") < html.indexOf(">Antes<"));
  assert.match(html, /repeat\(3,1fr\)/);
});

test("a terminal session is drawn as text, escaped and in its own colors", (t) => {
  const { ledger, dir } = setup(t, (l, d) => {
    fs.writeFileSync(path.join(d, "b.txt"), "$ app add <x>\n\u001b[31merro\u001b[0m");
    fs.writeFileSync(path.join(d, "a.txt"), "$ app add <x>\nok");
    Object.assign(l.findings[0], { before: "b.txt", after: "a.txt" });
  });
  assert.deepEqual(checkLedger(ledger, dir, dir), []);
  const html = pairHtml(ledger.findings[0], ledger, dir);
  assert.match(html, /app add &lt;x&gt;\n<span style="color:#ff7b72;">erro</);
  // The Before/After badge color once painted every colored word of the terminal.
  assert.doesNotMatch(html, /\.(before|after) span/);
});

test("terminal colors survive, so an error still looks like an error", () => {
  assert.match(terminalHtml("$ app\n\u001b[1;31mfalhou <x>\u001b[0m ok"), /<span style="color:#ff7b72;font-weight:700">falhou &lt;x&gt;<\/span> ok$/);
  assert.match(terminalHtml("$ app\n\u001b[38;2;1;2;3mazul\u001b[39m fim"), /color:rgb\(1,2,3\);">azul<\/span> fim$/);
});

test("a redrawn progress line shows its last state, and cursor codes vanish", () => {
  assert.equal(terminalHtml("$ app\r\n10%\r50%\r100%\r\n\u001b[?25h\u001b]0;app\u0007pronto\r\n"), "$ app\n100%\npronto");
});

test("a terminal capture without the command typed fails: the reader could not repeat it", (t) => {
  const { errors } = setup(t, (l, d) => {
    fs.writeFileSync(path.join(d, "b.txt"), "erro");
    fs.writeFileSync(path.join(d, "a.txt"), "$ app list\nok");
    Object.assign(l.findings[0], { before: "b.txt", after: "a.txt" });
  });
  assert.match(errors, /before terminal capture must start with the command/);
  assert.doesNotMatch(errors, /after terminal/);
});

test("the command exits 1 on gaps, 0 with markdown, and 2 on bad usage", (t) => {
  const { dir, ledger } = setup(t);
  const git = (...args) => spawnSync("git", ["-C", dir, "-c", "user.name=qa", "-c", "user.email=qa@example.com", ...args], { encoding: "utf8" }).stdout.trim();
  git("init", "-q");
  git("commit", "-q", "--allow-empty", "-m", "fix");
  ledger.findings[0].commit = git("rev-parse", "HEAD");
  assert.deepEqual(checkCommits({ findings: [{ id: "B1", status: "fixed", commit: "abc1234" }, { id: "B2", status: "fixed", commit: "--help" }] }, dir), ["B1: commit abc1234 is not in this branch", "B2: commit --help is not in this branch"]);
  const file = path.join(dir, "qa.json");
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: "utf8" });
  fs.writeFileSync(file, JSON.stringify(ledger));
  const ok = run(file, "--markdown");
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /IMAGE_URL\/B1\.png/);
  fs.writeFileSync(file, JSON.stringify({ ...ledger, features: [] }));
  assert.equal(run(file).status, 1);
  assert.equal(run(file, "--pairs").status, 2);
});
