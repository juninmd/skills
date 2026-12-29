#!/usr/bin/env node
// Play the scenes of a tour in the real app and save its frames for build-gif.mjs.
// Usage: node record.mjs <scenes.mjs> --out <folder> [--base <url>] [--only <feature,feature>] [--check]
// --check only compares scenes with the feature list. Exit: 0 ok, 1 gap, failed scene or browser error, 2 usage error.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { launchBrowser } from "./browser.mjs";
import { Director, prepareFolder } from "./director.mjs";

const USAGE = "usage: record.mjs <scenes.mjs> --out <folder> [--base <url>] [--only <feature,feature>] [--check]";
const CAPTION_HEIGHT = 60;
const DEFAULTS = {
  base: "http://localhost:3000",
  viewport: { width: 1280, height: 760 },
  context: {},
  ready: async () => {},
  timeout: 15_000,
  ignoreErrors: [],
  caption: { background: "#0b0b0d", color: "#ececf1", accent: "#b3a2f0", font: "system-ui, sans-serif" },
};

/** argv -> options or { error } */
export function parseArgs(argv) {
  const options = { scenes: "", out: "", base: "", only: [], check: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--check") options.check = true;
    else if (["--out", "--base", "--only"].includes(arg)) {
      const value = argv[++i];
      if (!value || value.startsWith("--")) return { error: `${arg} needs a value` };
      options[arg.slice(2)] = arg === "--only" ? value.split(",").filter(Boolean) : value;
    } else if (arg.startsWith("--") || options.scenes) return { error: `unexpected argument '${arg}'` };
    else options.scenes = arg;
  }
  if (!options.scenes) return { error: "the scenes file is required" };
  if (!options.out && !options.check) return { error: "--out <folder> is required" };
  return options;
}

/** A feature needs a scene or a written reason for having none */
export function coverageErrors({ features = [], skipped = {}, scenes = [] }) {
  const errors = [];
  const filmed = new Set(scenes.map((scene) => scene.feature));
  for (const feature of features) {
    const reason = Object.hasOwn(skipped, feature) ? String(skipped[feature] ?? "").trim() : null;
    if (filmed.has(feature) && reason !== null) errors.push(`${feature}: has a scene and is also in skipped`);
    else if (!filmed.has(feature) && reason === null) errors.push(`${feature}: no scene; add one, or a reason in skipped`);
    else if (reason === "") errors.push(`${feature}: skipped without a reason`);
  }
  for (const feature of new Set([...filmed, ...Object.keys(skipped)])) {
    if (!features.includes(feature)) errors.push(`${feature}: not in the features list`);
  }
  if (!features.length) errors.push("the features list is empty");
  return errors;
}

export function selectScenes(scenes, only) {
  const unknown = only.filter((feature) => !scenes.some((scene) => scene.feature === feature));
  if (unknown.length) throw new Error(`no scene for: ${unknown.join(", ")}`);
  return only.length ? scenes.filter((scene) => only.includes(scene.feature)) : scenes;
}

async function saveCaptions(browser, base, scenes, { width, caption, out, context }) {
  const page = await browser.newPage({ ...context, viewport: { width, height: CAPTION_HEIGHT }, bypassCSP: true });
  await page.goto(base); // so that the caption can use the fonts the app loads
  for (const [i, { title, text }] of scenes.entries()) {
    const overflows = await page.evaluate(async ({ title, text, step, percent, caption }) => {
      // Outside the body and in a shadow root, so that the app can neither replace nor restyle it.
      document.querySelector("app-tour-caption")?.remove();
      const host = document.documentElement.appendChild(document.createElement("app-tour-caption"));
      const root = host.attachShadow({ mode: "open" });
      const add = (parent, css, content = "") => {
        const element = parent.appendChild(document.createElement("div"));
        element.style.cssText = css;
        element.textContent = content;
        return element;
      };
      const bar = add(root, `position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;gap:14px;padding:0 22px;background:${caption.background};color:${caption.color};font:400 19px ${caption.font};white-space:nowrap`);
      add(bar, `font-weight:600;color:${caption.accent}`, title);
      add(bar, "", text);
      add(bar, "margin-left:auto;font-size:15px;opacity:.6", step);
      add(bar, `position:absolute;left:0;bottom:0;height:3px;width:${percent}%;background:${caption.accent}`);
      await document.fonts.ready;
      return bar.scrollWidth > window.innerWidth;
    }, { title, text, caption, step: `${i + 1}/${scenes.length}`, percent: ((i + 1) / scenes.length) * 100 });
    if (overflows) throw new Error(`caption too long for the bar: ${title}`);
    await page.screenshot({ path: path.join(out, `caption-${i}.png`), scale: "css" });
    if (!(await page.locator("app-tour-caption").count())) throw new Error(`the app replaced the page while the caption '${title}' was saved; record again`);
  }
  await page.close();
}

async function play({ tour, scenes, out, base }) {
  const config = { ...DEFAULTS, ...tour.config, caption: { ...DEFAULTS.caption, ...tour.config?.caption } };
  const url = base || config.base;
  prepareFolder(out);
  const browser = await launchBrowser();
  const errors = [];
  const note = (text) => config.ignoreErrors.some((pattern) => pattern.test(text)) || errors.push(text);
  const open = async (options = {}) => {
    const context = await browser.newContext({ viewport: config.viewport, reducedMotion: "reduce", ...config.context, ...options });
    const page = await context.newPage();
    page.setDefaultTimeout(config.timeout);
    page.on("pageerror", (error) => note(`pageerror: ${error.message}`));
    page.on("console", (message) => message.type() === "error" && note(`console: ${message.text()} (${message.location().url})`));
    await page.goto(url);
    await config.ready(page);
    return page;
  };
  try {
    const page = await open();
    const director = new Director(page, out);
    // Before the scenes, so that a caption that does not fit costs seconds and not a full recording.
    await saveCaptions(browser, url, scenes, { width: director.size.width, caption: config.caption, out, context: config.context });
    for (const [i, scene] of scenes.entries()) {
      console.log(`${i + 1}/${scenes.length} ${scene.feature}`);
      director.startScene(scene);
      try {
        await scene.run(director, page, { open });
      } catch (error) {
        await page.screenshot({ path: path.join(out, "failure.png") }).catch(() => {});
        throw new Error(`scene '${scene.feature}' failed (see ${path.join(out, "failure.png")}): ${error.message}`);
      }
      if (director.frames.at(-1)?.scene !== i) throw new Error(`scene '${scene.feature}' recorded no frame`);
    }
    if (errors.length) throw new Error(`the browser reported errors:\n${[...new Set(errors)].join("\n")}`);
    director.save(config.caption); // last, so that a failed run leaves nothing for build-gif.mjs to use
  } finally {
    await browser.close();
  }
}

export async function main(argv) {
  const options = parseArgs(argv);
  if (options.error) {
    console.error(`ERROR: ${options.error}\n${USAGE}`);
    return 2;
  }
  try {
    const tour = await import(pathToFileURL(path.resolve(options.scenes)).href);
    const gaps = coverageErrors(tour);
    if (gaps.length) throw new Error(`feature coverage:\n${gaps.join("\n")}`);
    const skipped = Object.entries(tour.skipped ?? {}).map(([feature, reason]) => `\n  no scene: ${feature} (${reason})`);
    console.log(`${tour.features.length} features, ${tour.scenes.length} scenes${skipped.join("")}`);
    if (!options.check) await play({ tour, scenes: selectScenes(tour.scenes, options.only), out: options.out, base: options.base });
    return 0;
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2));
}
