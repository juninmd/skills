import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ansiToHtml, main, parseArgs, quoteForCmd, renderPage } from "../skills/test-engineering/scripts/capture-terminal.mjs";

// Stands in for the browser: keeps the page that would have been photographed.
function capture(args, shoot) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "capture-test-"));
  const seen = { html: "", err: "" };
  const fakeShoot = (html, out) => {
    seen.html = fs.readFileSync(html, "utf8");
    fs.writeFileSync(out, "png");
    return "";
  };
  try {
    const io = { shoot: shoot ?? fakeShoot, log: () => {}, warn: (line) => (seen.err += line) };
    seen.code = main(["--out", path.join(dir, "shot.png"), ...args], io);
    return seen;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const nodeScript = (dir, source) => {
  const file = path.join(dir, "cli.mjs");
  fs.writeFileSync(file, source);
  return file;
};

test("a failing command is still captured, with its own exit code and both streams in order", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "capture-cli-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = nodeScript(dir, "import fs from 'node:fs'; fs.writeSync(1,'one\\n'); fs.writeSync(2,'two\\n'); fs.writeSync(1,'three\\n'); process.exit(3);");
  const { code, html } = capture(["--", process.execPath, file]);
  assert.equal(code, 0);
  assert.match(html, /one\ntwo\nthree/);
  assert.match(html, /class="bad">exit 3</);
});

test("output cannot inject markup into the image", () => {
  assert.equal(ansiToHtml("<img src=x> & \x1b[31m<b>\x1b[0m"), '&lt;img src=x&gt; &amp; <span style="color:#ff7b72;">&lt;b&gt;</span>');
});

test("cursor moves, titles, and overwritten progress lines are not printed as text", () => {
  assert.equal(ansiToHtml("\x1b]0;title\x07\x1b[2K10%\r100%\r\ndone"), "100%\ndone");
});

test("an escape the renderer does not draw never swallows the text after it", () => {
  for (const code of ["\x1b[4:3m", "\x1b[38:5:1m", "\x1b[>4;1m", "\x1b(B", "\x1b[?25l"]) {
    assert.match(ansiToHtml(`\x1b[31m${code}FAILED 3 tests`), />FAILED 3 tests</, JSON.stringify(code));
  }
  assert.equal(ansiToHtml("result\r\x1b[0m\nnext"), "result\nnext");
});

test("the printed command keeps the argument boundaries", () => {
  assert.match(renderPage({ command: ["git", "commit", "-m", "a b"], output: "", status: 0 }), /\$ git commit -m 'a b'</);
  assert.equal(quoteForCmd('a "b" > c'), '"a ""b"" > c"');
});

test("a shortened capture says how many lines it hides", () => {
  const page = renderPage({ command: ["x"], output: "a\nb\nc\n", status: 0, tail: 1 });
  assert.match(page, /\[2 earlier lines not shown\]/);
  assert.doesNotMatch(renderPage({ command: ["x"], output: "a\n", status: 0, tail: 1 }), /not shown/);
});

test("no browser and no such command both fail instead of claiming an image", () => {
  assert.equal(capture(["--", process.execPath, "--version"], () => "browser missing").code, 2);
  if (process.platform !== "win32") assert.equal(capture(["--", "no-such-command-here"]).code, 2);
});

test("usage errors name the problem", () => {
  assert.match(parseArgs(["--out", "a.png"]).error, /after --/);
  assert.match(parseArgs(["--", "ls"]).error, /--out/);
  assert.match(parseArgs(["--out", "a.txt", "--", "ls"]).error, /--out/);
  assert.match(parseArgs(["--out", "a.png", "--tail", "0", "--", "ls"]).error, /--tail/);
});
