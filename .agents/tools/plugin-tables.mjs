// The generated plugin tables in README.md and docs/getting-started.md live
// between one pair of markers. Generator writes the block; validator compares it.
import fs from "node:fs";
import path from "node:path";

export const TABLE_MARKERS = ["<!-- plugins:table:start -->", "<!-- plugins:table:end -->"];

export function replaceTable(file, table, emit) {
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, "utf8");
  const [start, end] = TABLE_MARKERS;
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (from === -1 || to === -1 || to < from) {
    throw new Error(`${file} is missing the plugins table markers ${start} ... ${end}`);
  }
  emit(file, `${text.slice(0, from + start.length)}\n${table}\n${text.slice(to)}`);
}

export function checkTable(root, file, table, errors) {
  if (!fs.existsSync(file)) return;
  const label = path.relative(root, file).split(path.sep).join("/");
  const text = fs.readFileSync(file, "utf8");
  const [start, end] = TABLE_MARKERS;
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (from === -1 || to === -1 || to < from) {
    errors.push(`${label} is missing the plugins table markers; run pnpm run plugins:generate`);
    return;
  }
  const actual = text.slice(from + start.length, to).trim();
  if (actual !== table.trim()) errors.push(`${label} plugins table is stale; run pnpm run plugins:generate`);
}
