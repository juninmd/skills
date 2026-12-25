// Renders docs/hero/hero.html frame by frame (every frame is a pure function of time) into a GIF.
// Usage: node docs/hero/render.mjs [out.gif]   Requires playwright and ffmpeg on PATH.
import { createRequire } from "node:module";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TIER1_PER_SKILL_BUDGET } from "../../.agents/tools/tokens-report.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] ?? path.join(here, "../public/images/hero.gif"));
const FPS = 15, SECONDS = 10.5, HOLD_FROM = 9.0;
const root = path.join(here, "../..");
const names = fs.readdirSync(path.join(root, ".agents/skills")).sort();

// The numbers on screen come from the validators, so a new render never shows an old catalog.
function measure(args, pattern) {
  const { stdout, status } = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const match = pattern.exec(stdout);
  if (status !== 0 || !match) throw new Error(`node ${args.join(" ")}: exit ${status}, no match for ${pattern}`);
  return match.slice(1).map(Number);
}
const [first, prompts] = measure([".agents/tools/run-evals.mjs", ".agents"], /routing: (\d+)\/(\d+) prompts/);
const suites = fs.readdirSync(path.join(root, ".agents/tools")).filter((file) => file.endsWith(".test.mjs")).map((file) => `.agents/tools/${file}`);
const [tests] = measure(["--test", "--test-reporter=tap", ...suites], /^# tests (\d+)$/m);
const stats = [
  [names.length, "skills routed by description", ""],
  [first, `of ${prompts} routing prompts pick the right skill first`, ""],
  [TIER1_PER_SKILL_BUDGET, "tokens per skill description", "≤"],
  [tests, "validator tests in CI", ""],
];
const html = fs.readFileSync(path.join(here, "hero.html"), "utf8")
  .replace("__NAMES__", names.join(" "))
  .replace("__STATS__", JSON.stringify(stats));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 420 } });
await page.setContent(html);
const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
  "-vf", "split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4", "-loop", "0", out],
  { stdio: ["pipe", "inherit", "inherit"] });
for (let i = 0; i < FPS * SECONDS; i++) {
  await page.evaluate((t) => window.render(t), Math.min(i / FPS, HOLD_FROM + 0.5));
  ff.stdin.write(await page.screenshot({ type: "png" }));
}
ff.stdin.end();
await new Promise((r) => ff.on("close", r));
await browser.close();
console.log(`wrote ${out}`);
