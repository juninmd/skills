import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Director, prepareFolder, thin } from "../skills/app-tour/scripts/director.mjs";
import { concatList, parseArgs as parseBuildArgs, resultFrames } from "../skills/app-tour/scripts/build-gif.mjs";
import { coverageErrors, parseArgs, selectScenes } from "../skills/app-tour/scripts/record.mjs";
import { classify } from "../skills/finishing-dev/scripts/audit-plan.mjs";

const skill = fileURLToPath(new URL("../skills/app-tour/", import.meta.url));

function temporaryFolder(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "app-tour-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function fakePage() {
  const calls = [];
  return {
    calls,
    viewportSize: () => ({ width: 1000, height: 600 }),
    screenshot: async ({ path: file }) => fs.writeFileSync(file, ""),
    waitForTimeout: () => new Promise((resolve) => setImmediate(resolve)),
    mouse: { move: async () => {}, click: async (x, y) => calls.push(["click", x, y]) },
    keyboard: { type: async (text) => calls.push(["type", text]), press: async (key) => calls.push(["press", key]) },
  };
}
const locator = (box) => ({ scrollIntoViewIfNeeded: async () => {}, boundingBox: async () => box });

test("a feature with neither a scene nor a reason is a gap, so a tour cannot claim to show everything", () => {
  const scenes = [{ feature: "chat" }];
  assert.deepEqual(coverageErrors({ features: ["chat"], scenes }), []);
  assert.deepEqual(coverageErrors({ features: ["chat", "api"], skipped: { api: "no screen" }, scenes }), []);
  assert.match(coverageErrors({ features: ["chat", "api"], scenes })[0], /^api: no scene/);
  assert.match(coverageErrors({ features: ["chat", "api"], skipped: { api: " " }, scenes })[0], /without a reason/);
  assert.match(coverageErrors({ features: ["chat"], skipped: { chat: "slow" }, scenes })[0], /also in skipped/);
  assert.match(coverageErrors({ features: [], scenes: [] })[0], /empty/);
});

test("a scene or a skip for an undeclared feature is reported, because the list has drifted", () => {
  const errors = coverageErrors({ features: ["chat"], skipped: { old: "removed" }, scenes: [{ feature: "chat" }, { feature: "new" }] });
  assert.deepEqual(errors.map((error) => error.split(":")[0]), ["new", "old"]);
});

test("--only keeps the tour order and rejects a feature without a scene", () => {
  const scenes = [{ feature: "a" }, { feature: "b" }, { feature: "c" }];
  assert.deepEqual(selectScenes(scenes, ["c", "a"]).map((scene) => scene.feature), ["a", "c"]);
  assert.equal(selectScenes(scenes, []).length, 3);
  assert.throws(() => selectScenes(scenes, ["a", "z"]), /no scene for: z/);
});

test("arguments: --out is required unless only the coverage is checked", () => {
  assert.match(parseArgs(["s.mjs"]).error, /--out/);
  assert.equal(parseArgs(["s.mjs", "--check"]).error, undefined);
  assert.deepEqual(parseArgs(["s.mjs", "--out", "t", "--only", "a,b"]).only, ["a", "b"]);
  assert.match(parseArgs(["s.mjs", "--out", "--check"]).error, /needs a value/);
  assert.match(parseArgs(["s.mjs", "--fast"]).error, /unexpected/);
});

test("the output folder is emptied only when the recorder made it", (t) => {
  const dir = temporaryFolder(t);
  const mine = path.join(dir, "tour");
  prepareFolder(mine);
  fs.writeFileSync(path.join(mine, "0000.png"), "");
  prepareFolder(mine);
  assert.equal(fs.existsSync(path.join(mine, "0000.png")), false);

  fs.writeFileSync(path.join(dir, "notes.txt"), "keep");
  assert.throws(() => prepareFolder(dir), /did not write/);
  assert.equal(fs.readFileSync(path.join(dir, "notes.txt"), "utf8"), "keep");
});

test("a click is filmed where it happens, and time the app spends is not GIF time", async (t) => {
  const dir = temporaryFolder(t);
  const page = fakePage();
  const director = new Director(page, dir);
  director.startScene({ title: "Chat", text: "ask" });
  await director.hold(1000);
  await director.click(locator({ x: 100, y: 50, width: 80, height: 20 }), { settle: 9000, hold: 700 });
  director.save({ background: "#000" });

  assert.deepEqual(page.calls, [["click", 140, 60]]);
  const { frames, scenes, width } = JSON.parse(fs.readFileSync(path.join(dir, "timeline.json"), "utf8"));
  const clicked = frames.find((frame) => frame.click);
  assert.deepEqual([clicked.x, clicked.y], [140, 60]);
  assert.equal(frames.reduce((sum, frame) => sum + frame.ms, 0), 1000 + 3 * 50 + 200 + 120 + 700);
  assert.deepEqual([scenes.length, width], [1, 1000]);
});

test("a hidden target fails the scene instead of clicking somewhere else", async (t) => {
  const page = fakePage();
  const director = new Director(page, temporaryFolder(t));
  await assert.rejects(director.click(locator(null)), /not visible/);
  assert.deepEqual(page.calls, []);
});

test("until() films the wait and rethrows its failure", async (t) => {
  const director = new Director(fakePage(), temporaryFolder(t));
  director.startScene({ title: "a", text: "b" });
  await assert.rejects(director.until(Promise.reject(new Error("no answer"))), /no answer/);
  assert.ok(director.frames.length >= 1);
});

test("a long wait keeps its first and last frames but not its length", async (t) => {
  assert.deepEqual(thin([1, 2, 3, 4, 5, 6, 7, 8, 9], 3), [1, 5, 9]);
  const director = new Director(fakePage(), temporaryFolder(t));
  director.startScene({ title: "a", text: "b" });
  await director.hold(1000);
  let ticks = 0;
  const slow = new Promise((resolve) => {
    const tick = () => (++ticks > 200 ? resolve() : setImmediate(tick));
    tick();
  });
  await director.until(slow, { max: 720 });
  assert.equal(director.frames[0].ms, 1000);
  assert.ok(director.shots > 10, "the wait was filmed");
  assert.equal(director.frames.length, 1 + 4);
});

test("typing never splits a character", async (t) => {
  const page = fakePage();
  await new Director(page, temporaryFolder(t)).type("abc👋ok");
  assert.deepEqual(page.calls, [["type", "abc👋"], ["type", "ok"]]);
});

test("the contact sheet shows the result of a scene, not a longer hold before the action", () => {
  const frame = (scene, ms) => ({ scene, ms });
  const frames = [frame(0, 1200), frame(0, 200), frame(0, 250), frame(1, 60), frame(1, 250)];
  assert.deepEqual(resultFrames({ scenes: [{}, {}], frames }), [2, 4]);
});

test("the last frame keeps its duration, which ffmpeg drops unless the file is repeated", () => {
  const list = concatList([{ ms: 200 }, { ms: 1500 }], (i) => `${i}.png`).split("\n");
  assert.deepEqual(list.slice(1), ["file 0.png", "duration 0.2", "file 1.png", "duration 1.5", "file 1.png"]);
});

test("the GIF builder rejects a target that is not a GIF and a size limit that is not a number", () => {
  assert.equal(parseBuildArgs(["frames", "tour.gif"]).maxMb, 5);
  assert.match(parseBuildArgs(["frames", "README.md"]).error, /\.gif/);
  assert.match(parseBuildArgs(["frames", "tour.gif", "--max-mb", "big"]).error, /positive/);
});

test("the example scenes pass the coverage check from the command line", () => {
  const run = spawnSync(process.execPath, [path.join(skill, "scripts/record.mjs"), path.join(skill, "assets/scenes.example.mjs"), "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /no scene: webhooks/);
});

test("finishing-dev asks for the tour GIF when the diff touches UI", () => {
  const { audits } = classify([{ status: "M", path: "web/src/Chat.tsx" }]);
  assert.match(audits.find((audit) => audit.id === "ui").evidence, /app-tour/);
});
