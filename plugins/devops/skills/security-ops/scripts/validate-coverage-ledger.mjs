#!/usr/bin/env node
// Structural check for a security audit coverage-ledger.json.
// Proves format and ledger consistency only; it never proves coverage.
// Contract: references/audit-reconnaissance.md ("Deterministic coverage ledger").
import fs from "node:fs";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_UNITS = 10000;
const MAX_DEPTH = 64;
const MAX_COLLECTION = 1000;
const MAX_VALUES = 500000;
const MAX_ERRORS = 100;

const REQUIRED = [
  "coverage_id",
  "canonical_refs",
  "surface",
  "boundary",
  "subsystem",
  "attack_class",
  "starting_paths",
  "status",
];

function depth(value, current = 1) {
  if (current > MAX_DEPTH) return current;
  if (value && typeof value === "object") {
    const children = Array.isArray(value) ? value : Object.values(value);
    return children.reduce((max, child) => Math.max(max, depth(child, current + 1)), current);
  }
  return current;
}

function values(value) {
  if (!value || typeof value !== "object") return 1;
  const children = Array.isArray(value) ? value : Object.values(value);
  return 1 + children.reduce((sum, child) => sum + values(child), 0);
}

function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("usage: node scripts/validate-coverage-ledger.cjs <coverage-ledger.json>");
    process.exit(2);
  }

  let size = 0;
  try {
    size = fs.statSync(file).size;
  } catch {
    console.error(`${file}: cannot be read`);
    process.exit(2);
  }
  if (size > MAX_BYTES) {
    console.error(`${file}: ${size} bytes exceeds the ${MAX_BYTES}-byte ceiling`);
    process.exit(1);
  }

  let units;
  try {
    units = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`${file}: invalid JSON: ${error.message}`);
    process.exit(1);
  }

  const errors = [];
  const push = (message) => {
    if (errors.length < MAX_ERRORS) errors.push(message);
  };

  if (!Array.isArray(units)) {
    console.error(`${file}: top level must be an array of units`);
    process.exit(1);
  }
  if (units.length > MAX_UNITS) push(`${units.length} units exceeds the ${MAX_UNITS}-unit ceiling`);
  if (depth(units) > MAX_DEPTH) push(`nesting deeper than ${MAX_DEPTH} levels`);
  if (values(units) > MAX_VALUES) push(`more than ${MAX_VALUES} traversed values`);

  const seen = new Map();
  const ids = [];
  units.forEach((unit, index) => {
    const where = `unit ${index}`;
    if (!unit || typeof unit !== "object" || Array.isArray(unit)) {
      push(`${where}: not an object`);
      return;
    }
    for (const field of REQUIRED) {
      if (!Object.hasOwn(unit, field)) push(`${where}: missing '${field}'`);
    }
    if (typeof unit.coverage_id !== "string" || !unit.coverage_id) {
      push(`${where}: coverage_id must be a nonempty string`);
      return;
    }
    ids.push(unit.coverage_id);
    if (seen.has(unit.coverage_id)) {
      push(`${where}: duplicate coverage_id '${unit.coverage_id}' (first at unit ${seen.get(unit.coverage_id)})`);
    } else {
      seen.set(unit.coverage_id, index);
    }
    for (const [name, value] of Object.entries(unit)) {
      if (Array.isArray(value) && value.length > MAX_COLLECTION) {
        push(`${where}: '${name}' holds ${value.length} entries, over the ${MAX_COLLECTION}-entry ceiling`);
      }
    }
  });

  const sorted = [...ids].sort();
  if (ids.length !== sorted.length || ids.some((id, index) => id !== sorted[index])) {
    push("units are not sorted lexicographically by coverage_id");
  }

  if (errors.length) {
    for (const message of errors) console.error(`ERROR: ${message}`);
    if (errors.length === MAX_ERRORS) console.error(`ERROR: output capped at ${MAX_ERRORS} messages`);
    process.exit(1);
  }

  console.log(`coverage ledger ok: ${units.length} units, ids unique and sorted`);
}

main();
