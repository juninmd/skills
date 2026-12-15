#!/usr/bin/env node
// Verify a prototype before delivery: structure, offline-only assets, no repo pollution, and,
// with Playwright, overflow, console errors, network and keyboard-operable toggles at 390/1280 px.
// Usage: node check-prototype.mjs /abs/path/index.html   (exit 1 on any FAIL)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const MIN_SUGGESTIONS = 3;
export const MAX_SUGGESTIONS = 5;
export const WIDTHS = [390, 1280];

const row = (ok, text) => ({ ok, text });

export function staticChecks(html) {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const anchors = [...html.matchAll(/<a\b[^>]*\shref="#([^"]+)"/g)].map((m) => m[1]);
  const broken = anchors.filter((id) => !ids.has(id));
  const sections = [...html.matchAll(/<section\b[^>]*\sid="s\d+"/g)].length;
  const remote = [
    ...html.matchAll(/<(?:script|img|iframe)\b[^>]*\ssrc="(https?:)?\/\/[^"]+"/g),
    ...html.matchAll(/<link\b[^>]*\shref="(https?:)?\/\/[^"]+"[^>]*>/g),
  ].map((m) => m[0]);
  return [
    row(broken.length === 0, `anchors: ${anchors.length - broken.length}/${anchors.length} resolve${broken.length ? ` (missing #${broken.join(", #")})` : ""}`),
    row(sections >= MIN_SUGGESTIONS && sections <= MAX_SUGGESTIONS, `suggestion sections: ${sections} (want ${MIN_SUGGESTIONS} to ${MAX_SUGGESTIONS} with id="s1"..)`),
    row(remote.length === 0, `required remote assets: ${remote.length}`),
  ];
}

export function outsideWorkTree(file) {
  try {
    execFileSync("git", ["-C", path.dirname(file), "rev-parse", "--is-inside-work-tree"], { stdio: "pipe" });
    return row(false, "location: inside a git work tree; move the prototype out of the analyzed repo");
  } catch {
    return row(true, "location: outside any git work tree");
  }
}

async function browserChecks(file) {
  let chromium;
  try {
    // ESM import ignores NODE_PATH, where global Playwright installs usually live.
    ({ chromium } = await import("playwright").catch(() => createRequire(import.meta.url)("playwright")));
  } catch {
    return [row(true, "SKIP browser checks: playwright not installed; say so in the delivery")];
  }
  const rows = [];
  const browser = await chromium.launch();
  try {
    for (const width of WIDTHS) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      const external = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("request", (r) => !/^(file|data|blob|about):/.test(r.url()) && external.push(r.url()));
      await page.goto(pathToFileURL(file).href);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      rows.push(row(!overflow && errors.length === 0, `${width} px: overflow ${overflow}, console errors ${errors.length}${errors[0] ? ` (${errors[0]})` : ""}`));
      if (width === WIDTHS[0]) {
        const [pass, total, dead] = await toggleChecks(page);
        rows.push(row(pass === total, `toggles: ${pass}/${total} turn aria-pressed on with Enter and are clickable${dead.length ? ` (failed: ${dead.join(", ")})` : ""}`));
      }
      rows.push(row(external.length === 0, `${width} px: network requests ${external.length}${external[0] ? ` (${external[0]})` : ""}`));
      await page.screenshot({ path: path.join(path.dirname(file), `shot-${width}.png`), fullPage: true });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  rows.push(row(true, `screenshots: ${path.dirname(file)}/shot-{${WIDTHS.join(",")}}.png`));
  return rows;
}

// A toggle re-rendered on activation is matched by its label, since its old node is gone.
async function toggleChecks(page) {
  const total = await page.locator("button[aria-pressed]").count();
  let pass = 0;
  const dead = [];
  for (let i = 0; i < total; i++) {
    const button = page.locator("button[aria-pressed]").nth(i);
    if (!(await button.count()) || !(await button.isVisible())) continue;
    const label = (await button.textContent()).trim();
    const handle = await button.elementHandle();
    const clickable = await button.click({ trial: true, timeout: 2000 }).then(() => true, () => false);
    await button.focus();
    await page.keyboard.press("Enter");
    const pressed = await handle.evaluate(
      (b, text) => (b.isConnected ? b.getAttribute("aria-pressed") === "true"
        : [...document.querySelectorAll("button[aria-pressed=true]")].some((x) => x.textContent.trim() === text)),
      label,
    );
    if (clickable && pressed) pass++;
    else dead.push(label || `#${i}`);
  }
  return [pass, pass + dead.length, dead];
}

async function main() {
  const file = path.resolve(process.argv[2] ?? "");
  if (!process.argv[2] || !fs.existsSync(file)) {
    console.error("usage: check-prototype.mjs /abs/path/index.html");
    process.exit(2);
  }
  const rows = [...staticChecks(fs.readFileSync(file, "utf8")), outsideWorkTree(file), ...(await browserChecks(file))];
  for (const { ok, text } of rows) console.log(`${ok ? "ok  " : "FAIL"} ${text}`);
  process.exit(rows.every((r) => r.ok) ? 0 : 1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
