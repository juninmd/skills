// The generated plugin and context tables live between marker pairs. Generator
// writes each block; validator compares it.
import fs from "node:fs";
import path from "node:path";

export const TABLE_MARKERS = ["<!-- plugins:table:start -->", "<!-- plugins:table:end -->"];
export const CONTEXT_TABLE_MARKERS = ["<!-- contexts:table:start -->", "<!-- contexts:table:end -->"];

export function replaceTable(file, table, emit, markers = TABLE_MARKERS, tableLabel = "plugins") {
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, "utf8");
  const [start, end] = markers;
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (from === -1 || to === -1 || to < from) {
    throw new Error(`${file} is missing the ${tableLabel} table markers ${start} ... ${end}`);
  }
  emit(file, `${text.slice(0, from + start.length)}\n${table}\n${text.slice(to)}`);
}

export function checkTable(root, file, table, errors, markers = TABLE_MARKERS, tableLabel = "plugins") {
  if (!fs.existsSync(file)) return;
  const label = path.relative(root, file).split(path.sep).join("/");
  const text = fs.readFileSync(file, "utf8");
  const [start, end] = markers;
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (from === -1 || to === -1 || to < from) {
    errors.push(`${label} is missing the ${tableLabel} table markers; run pnpm run plugins:generate`);
    return;
  }
  const actual = text.slice(from + start.length, to).trim();
  if (actual !== table.trim()) errors.push(`${label} ${tableLabel} table is stale; run pnpm run plugins:generate`);
}

function parseContextRows(block) {
  const rows = new Map();
  for (const line of block.split("\n")) {
    const cells = line.split("|").map((cell) => cell.trim());
    const match = cells[2]?.match(/^`([^`]+)`$/);
    if (match) rows.set(match[1], cells);
  }
  return rows;
}

export function checkContextTable(root, file, table, errors) {
  if (!fs.existsSync(file)) return;
  const label = path.relative(root, file).split(path.sep).join("/");
  const text = fs.readFileSync(file, "utf8");
  const [start, end] = CONTEXT_TABLE_MARKERS;
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (from === -1 || to === -1 || to < from) {
    errors.push(`${label} is missing the contexts table markers; run pnpm run plugins:generate`);
    return;
  }
  const actualBlock = text.slice(from + start.length, to).trim();
  const expectedBlock = table.trim();
  const expectedRows = parseContextRows(expectedBlock);
  const actualRows = parseContextRows(actualBlock);
  const found = [];
  for (const [id, expected] of expectedRows) {
    const actual = actualRows.get(id);
    if (!actual) {
      found.push(`${label} context table is missing row for ${id}; run pnpm run plugins:generate`);
      continue;
    }
    if (actual.join("|") === expected.join("|")) continue;
    const expectedCount = expected[3]?.replaceAll("*", "");
    const actualCount = actual[3]?.replaceAll("*", "");
    found.push(
      expectedCount !== actualCount
        ? `${label} context table: ${id} says ${actualCount} skills, .agents/plugins.yaml has ${expectedCount}; run pnpm run plugins:generate`
        : `${label} context table row for ${id} is stale; run pnpm run plugins:generate`,
    );
  }
  for (const id of actualRows.keys()) {
    if (!expectedRows.has(id)) found.push(`${label} context table has unknown row ${id}; run pnpm run plugins:generate`);
  }
  if (actualBlock !== expectedBlock && found.length === 0) {
    found.push(`${label} context table is stale; run pnpm run plugins:generate`);
  }
  errors.push(...found);
}
