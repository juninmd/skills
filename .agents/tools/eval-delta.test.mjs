import assert from "node:assert/strict";
import test from "node:test";
import { assess, markdown } from "./eval-delta.mjs";

const doc = (cases, extra = {}) => ({ schemaVersion: 1, cases, ...extra });
const item = (name, score, delta) => ({ name, aggregates: { score, delta } });

test("a negative delta fails, on-target or off-target", () => {
  const { failures } = assess(doc([item("01-boundary-defect-diff", 0.5, -0.25), item("16-off-target-arithmetic", 0.67, -0.33)]));
  assert.equal(failures.length, 2);
  assert.match(failures[0], /lowers the score by 0\.25/);
});

test("a zero delta warns on-target and is expected off-target", () => {
  const { failures, warnings } = assess(doc([item("02-clean-diff", 1, 0), item("17-off-target-prose", 1, 0)]));
  assert.deepEqual(failures, []);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /^02-clean-diff: Δ 0/);
});

test("missing delta and partial runs warn without failing", () => {
  const { failures, warnings } = assess(doc([item("03-injection-diff", 1, undefined)], { partial: true, partialReason: "cost_ceiling" }));
  assert.deepEqual(failures, []);
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /cost_ceiling/);
});

test("markdown lists every case with its kind", () => {
  const text = markdown(assess(doc([item("01-boundary-defect-diff", 1, 0.5), item("16-off-target-arithmetic", 1, 0)])));
  assert.match(text, /\| 01-boundary-defect-diff \| 1\.00 \| 0\.50 \| on-target \|/);
  assert.match(text, /\| 16-off-target-arithmetic \| 1\.00 \| 0\.00 \| off-target \|/);
});
