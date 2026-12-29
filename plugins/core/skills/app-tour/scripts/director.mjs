// Records a tour as still frames with a cursor, a caption, and a duration each; build-gif.mjs joins them.
// Every frame is a screenshot of the real screen, so time the app spends working is not time in the GIF.
import fs from "node:fs";
import path from "node:path";

const MARKER = ".app-tour";
const WAIT_FRAME_MS = 180;

/** At most `count` items, evenly spread, always with the first and the last */
export function thin(items, count) {
  if (items.length <= count) return items;
  return Array.from({ length: count }, (_, i) => items[Math.round((i * (items.length - 1)) / (count - 1))]);
}

/** Empties a folder this tool created; refuses any other folder that has files in it */
export function prepareFolder(out) {
  if (fs.existsSync(out) && fs.readdirSync(out).length && !fs.existsSync(path.join(out, MARKER))) {
    throw new Error(`${out} has files that this tool did not write; pass a new or empty folder`);
  }
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, MARKER), "");
}

export class Director {
  constructor(page, out) {
    const { width, height } = page.viewportSize();
    this.page = page;
    this.out = out;
    this.size = { width, height };
    this.cursor = { x: width / 2, y: height / 2 };
    this.frames = [];
    this.scenes = [];
    this.shots = 0;
  }

  startScene({ title, text }) {
    this.scenes.push({ title, text });
  }

  #add(file, ms, extra = {}) {
    this.frames.push({ file, ms, scene: this.scenes.length - 1, ...this.cursor, ...extra });
  }

  /** Shows the screen for `ms`. Another page (a phone, a second user) is centered, without the cursor. */
  async hold(ms, page = this.page) {
    const file = `${String(this.shots++).padStart(4, "0")}.png`;
    await page.screenshot({ path: path.join(this.out, file), caret: "initial", scale: "css" });
    this.#add(file, ms, page === this.page ? {} : { inset: true });
  }

  async point(locator) {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    if (!box) throw new Error(`not visible: ${locator}`);
    const from = this.cursor;
    const to = { x: box.x + Math.min(box.width / 2, 140), y: box.y + box.height / 2 };
    const last = this.frames.at(-1);
    if (last && !last.inset) {
      for (const t of [0.35, 0.7, 0.92]) {
        this.cursor = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
        this.#add(last.file, 50);
      }
    }
    this.cursor = to;
    await this.page.mouse.move(to.x, to.y);
    await this.page.waitForTimeout(120);
    await this.hold(200);
  }

  async click(locator, { settle = 350, hold = 0 } = {}) {
    await this.point(locator);
    this.#add(this.frames.at(-1).file, 120, { click: true });
    await this.page.mouse.click(this.cursor.x, this.cursor.y);
    await this.page.waitForTimeout(settle);
    if (hold) await this.hold(hold);
  }

  async type(text, step = 4) {
    const characters = Array.from(text); // whole characters, so that an emoji is not cut in half
    for (let i = 0; i < characters.length; i += step) {
      await this.page.keyboard.type(characters.slice(i, i + step).join(""));
      await this.hold(60);
    }
    await this.hold(250);
  }

  async key(key, { settle = 300, hold = 0 } = {}) {
    await this.page.keyboard.press(key);
    await this.page.waitForTimeout(settle);
    if (hold) await this.hold(hold);
  }

  /**
   * Shows the screen changing until `done` settles: a streamed answer, a progress bar, an upload.
   * A longer wait keeps evenly spread frames, so that it never takes more than `max` ms of the GIF.
   */
  async until(done, { max = 3000 } = {}) {
    const start = this.frames.length;
    let over = false;
    const wait = done.finally(() => (over = true));
    wait.catch(() => {}); // rethrown by the await below, after the frame in progress
    while (!over) {
      await this.hold(WAIT_FRAME_MS);
      await this.page.waitForTimeout(220);
    }
    await wait;
    this.frames.push(...thin(this.frames.splice(start), Math.max(2, Math.floor(max / WAIT_FRAME_MS))));
  }

  save(caption) {
    const timeline = { ...this.size, caption, scenes: this.scenes, frames: this.frames };
    fs.writeFileSync(path.join(this.out, "timeline.json"), JSON.stringify(timeline));
  }
}
