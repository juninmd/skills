import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { staticChecks, outsideWorkTree } from "../skills/opportunity-prototype/scripts/check-prototype.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const skeleton = fs.readFileSync(path.join(here, "../skills/opportunity-prototype/templates/prototype-skeleton.html"), "utf8");
const page = (sections, extra = "") =>
  `<nav><a href="#resumo">r</a>${sections.map((s) => `<a href="#${s}">${s}</a>`).join("")}</nav>` +
  `<header id="resumo"></header>${sections.map((s) => `<section class="band" id="${s}"></section>`).join("")}${extra}`;
const failed = (rows) => rows.filter((r) => !r.ok).map((r) => r.text);

test("a finished prototype with 3 to 5 suggestions and local assets passes", () => {
  assert.deepEqual(failed(staticChecks(page(["s1", "s2", "s3"]))), []);
});

test("the unfilled skeleton fails: one suggestion is not a decision", () => {
  assert.match(failed(staticChecks(skeleton)).join(), /suggestion sections: 1/);
});

test("more than five suggestions fails, so the owner still gets a short ranked list", () => {
  assert.match(failed(staticChecks(page(["s1", "s2", "s3", "s4", "s5", "s6"]))).join(), /sections: 6/);
});

test("a nav pill pointing to a missing section fails and names it", () => {
  const html = page(["s1", "s2", "s3"]).replace('id="s3"', 'id="s9"');
  assert.match(failed(staticChecks(html)).join(), /missing #s3/);
});

test("a required remote script or stylesheet fails: the prototype must open offline", () => {
  const html = page(["s1", "s2", "s3"], '<script src="https://cdn.example.com/x.js"></script><link rel="stylesheet" href="//fonts.example.com/a.css">');
  assert.match(failed(staticChecks(html)).join(), /remote assets: 2/);
});

test("a prototype saved inside a git work tree fails, so the analyzed repo stays untouched", () => {
  assert.equal(outsideWorkTree(fileURLToPath(import.meta.url)).ok, false);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "proto-"));
  try {
    assert.equal(outsideWorkTree(path.join(dir, "index.html")).ok, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
