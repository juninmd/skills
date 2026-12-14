import assert from "node:assert/strict";
import test from "node:test";
import { renderDelta } from "./tokens-delta.mjs";

test("delta names the skills that moved and flags an over-budget total", () => {
  const out = renderDelta(
    { tier1Total: 100, budget: 110, skills: { a: 60, b: 40 } },
    { tier1Total: 120, budget: 110, skills: { a: 60, b: 50, c: 10 } },
  );
  assert.match(out, /100 → 120 \(\+20\)/);
  assert.match(out, /over budget/);
  assert.match(out, /`c` \| new \| 10 \| \+10/);
  assert.doesNotMatch(out, /`a`/);
});
