#!/usr/bin/env node
// Join the frames saved by record.mjs into a looping GIF with a cursor and captions.
// Usage: node build-gif.mjs <folder> <out.gif> [--max-mb 5] [--sheet <contact-sheet.png>]
// Needs ffmpeg 5.1 or later. Exit: 0 written, 1 failed or over the size limit (the file is kept), 2 usage error.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { launchBrowser } from "./browser.mjs";

const USAGE = "usage: build-gif.mjs <folder> <out.gif> [--max-mb 5] [--sheet <contact-sheet.png>]";
const SHEET_COLUMNS = 4;
const SHEET_THUMB_WIDTH = 480;
const PALETTE =
  "split[a][b];[a]palettegen=max_colors=160:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle";

/** argv -> options or { error } */
export function parseArgs(argv) {
  const options = { paths: [], maxMb: 5, sheet: "" };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--max-mb") {
      options.maxMb = Number(argv[++i]);
      if (!(options.maxMb > 0)) return { error: "--max-mb needs a positive number" };
    } else if (argv[i] === "--sheet") {
      options.sheet = argv[++i] ?? "";
      if (!options.sheet.endsWith(".png")) return { error: "--sheet needs a .png path" };
    } else if (argv[i].startsWith("--")) return { error: `unexpected argument '${argv[i]}'` };
    else options.paths.push(argv[i]);
  }
  if (options.paths.length !== 2 || !options.paths[1].endsWith(".gif")) return { error: "a folder and a .gif path are required" };
  return options;
}

/** The last frame of each scene: what its action produced, not the screen before it */
export const resultFrames = ({ scenes, frames }) =>
  scenes.map((_, scene) => frames.findLastIndex((frame) => frame.scene === scene));

/** ffmpeg concat list; the last file is repeated because concat ignores its duration */
export function concatList(frames, nameOf) {
  const lines = frames.flatMap((frame, i) => [`file ${nameOf(i)}`, `duration ${frame.ms / 1000}`]);
  return ["ffconcat version 1.0", ...lines, `file ${nameOf(frames.length - 1)}`].join("\n");
}

const nameOf = (i) => `out-${String(i).padStart(4, "0")}.png`;
const dataUrl = (file) => `data:image/png;base64,${fs.readFileSync(file, "base64")}`;

async function compose(browser, folder, { width, height, caption, scenes, frames }) {
  const page = await browser.newPage();
  const urls = scenes.map((_, i) => dataUrl(path.join(folder, `caption-${i}.png`)));
  await page.setContent(`<style>
    body{margin:0;display:flex;flex-direction:column;background:${caption.background};overflow:hidden}
    #view{position:relative;width:${width}px;height:${height}px;display:flex;align-items:center;justify-content:center;overflow:hidden}
    #shot{max-width:100%;max-height:100%}
    #pointer{position:absolute}
    #ring{position:absolute;left:-17px;top:-17px;width:30px;height:30px;border:2px solid ${caption.accent};border-radius:50%}
    #ring::before{content:"";position:absolute;inset:0;border-radius:50%;background:${caption.accent};opacity:.43}
    svg{position:absolute;left:-1px;top:-1px;overflow:visible}
    </style><img id="bar"><div id="view"><img id="shot"><div id="pointer"><div id="ring"></div>
    <svg width="15" height="22"><path d="M0 0v17l4-4 3 7 3-1-3-7h6z" fill="#fff" stroke="#000"/></svg></div></div>`);
  await page.evaluate((src) => Object.assign(document.getElementById("bar"), { src }).decode(), urls[0]);
  const barHeight = await page.evaluate(() => document.getElementById("bar").naturalHeight);
  await page.setViewportSize({ width, height: height + barHeight });
  for (const [i, frame] of frames.entries()) {
    await page.evaluate(async ({ bar, shot, frame }) => {
      const at = (id) => document.getElementById(id);
      at("bar").src = bar;
      at("shot").src = shot;
      await Promise.all([at("bar").decode(), at("shot").decode()]);
      at("pointer").style.cssText = `left:${frame.x}px;top:${frame.y}px`;
      at("pointer").hidden = Boolean(frame.inset);
      at("ring").hidden = !frame.click;
    }, { bar: urls[frame.scene], shot: dataUrl(path.join(folder, frame.file)), frame });
    await page.screenshot({ path: path.join(folder, nameOf(i)) });
  }
  await page.close();
}

async function saveSheet(browser, files, target) {
  const columns = Math.min(files.length, SHEET_COLUMNS);
  const page = await browser.newPage({ viewport: { width: columns * SHEET_THUMB_WIDTH, height: 100 } });
  const images = files.map((file) => `<img width="${SHEET_THUMB_WIDTH}" src="${dataUrl(file)}">`).join("");
  await page.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#000">${images}`);
  await page.screenshot({ path: target, fullPage: true });
  await page.close();
}

export async function main(argv) {
  const options = parseArgs(argv);
  if (options.error) {
    console.error(`ERROR: ${options.error}\n${USAGE}`);
    return 2;
  }
  const [folder, target] = options.paths;
  let browser;
  try {
    browser = await launchBrowser();
    const timeline = JSON.parse(fs.readFileSync(path.join(folder, "timeline.json"), "utf8"));
    await compose(browser, folder, timeline);
    if (options.sheet) await saveSheet(browser, resultFrames(timeline).map((i) => path.join(folder, nameOf(i))), options.sheet);

    const list = path.join(folder, "list.txt");
    fs.writeFileSync(list, concatList(timeline.frames, nameOf));
    fs.mkdirSync(path.dirname(path.resolve(target)), { recursive: true });
    const args = ["-y", "-loglevel", "error", "-f", "concat", "-i", list, "-fps_mode", "passthrough", "-filter_complex", PALETTE, "-loop", "0", target];
    const { status, error } = spawnSync("ffmpeg", args, { stdio: "inherit" });
    if (status !== 0) throw new Error(`ffmpeg failed: ${error?.message ?? `exit ${status}`}`);

    const seconds = timeline.frames.reduce((sum, frame) => sum + frame.ms, 0) / 1000;
    const megabytes = fs.statSync(target).size / 1e6;
    console.log(`${target}: ${timeline.scenes.length} scenes, ${seconds.toFixed(0)} s, ${megabytes.toFixed(1)} MB`);
    if (megabytes > options.maxMb) throw new Error(`over ${options.maxMb} MB; see 'Too large' in the app-tour scene guide`);
    return 0;
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    return 1;
  } finally {
    await browser?.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2));
}
