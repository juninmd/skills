#!/usr/bin/env node
// Structural check for a security audit findings.json.
// Proves format only: it never decides whether a finding is real.
// Contract: references/audit-reporting.md (verdict contracts) and
// references/audit-reconnaissance.md (size ceilings).
import fs from "node:fs";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_RECORDS = 1000;
const MAX_DEPTH = 64;
const MAX_ERRORS = 100;

const REQUIRED = {
  confirmed: [
    "fingerprint",
    "title",
    "description",
    "root_cause",
    "intended_behavior",
    "trace",
    "evidence",
    "conditions",
    "execution",
    "remediation",
    "severity",
    "confidence",
  ],
  needs_validation: ["fingerprint", "title", "description", "claimed_root_cause", "trace", "evidence", "blockers"],
  rejected: ["fingerprint", "title", "description", "claimed_root_cause", "trace", "evidence", "reason"],
};

// Fields a verdict must not carry: mixing them hides which verdict was proven.
const FORBIDDEN = {
  confirmed: ["claimed_root_cause", "blockers", "validation_plan", "reason", "verdict"],
  needs_validation: ["severity", "execution", "remediation", "reason", "verdict"],
  rejected: ["severity", "execution", "remediation", "blockers", "validation_plan", "verdict"],
};

function depth(value, current = 1) {
  if (current > MAX_DEPTH) return current;
  if (value && typeof value === "object") {
    const children = Array.isArray(value) ? value : Object.values(value);
    return children.reduce((max, child) => Math.max(max, depth(child, current + 1)), current);
  }
  return current;
}

function verdictOf(record) {
  if (Object.hasOwn(record, "root_cause")) return "confirmed";
  if (Object.hasOwn(record, "blockers")) return "needs_validation";
  if (Object.hasOwn(record, "reason")) return "rejected";
  return null;
}

function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("usage: node scripts/validate-findings.cjs <findings.json>");
    process.exit(2);
  }

  const errors = [];
  const push = (message) => {
    if (errors.length < MAX_ERRORS) errors.push(message);
  };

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

  let findings;
  try {
    findings = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`${file}: invalid JSON: ${error.message}`);
    process.exit(1);
  }

  if (!Array.isArray(findings)) {
    console.error(`${file}: top level must be an array of records`);
    process.exit(1);
  }
  if (findings.length > MAX_RECORDS) {
    push(`${findings.length} records exceeds the ${MAX_RECORDS}-record ceiling`);
  }
  if (depth(findings) > MAX_DEPTH) {
    push(`nesting deeper than ${MAX_DEPTH} levels`);
  }

  const fingerprints = new Map();
  findings.forEach((record, index) => {
    const where = `record ${index}`;
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      push(`${where}: not an object`);
      return;
    }
    const verdict = verdictOf(record);
    if (!verdict) {
      push(`${where}: no verdict branch (needs root_cause, blockers, or reason)`);
      return;
    }
    for (const field of REQUIRED[verdict]) {
      if (!Object.hasOwn(record, field)) push(`${where}: ${verdict} record is missing '${field}'`);
    }
    for (const field of FORBIDDEN[verdict]) {
      if (Object.hasOwn(record, field)) push(`${where}: ${verdict} record must not carry '${field}'`);
    }
    if (typeof record.fingerprint === "string" && record.fingerprint) {
      if (fingerprints.has(record.fingerprint)) {
        push(`${where}: duplicate fingerprint '${record.fingerprint}' (first at record ${fingerprints.get(record.fingerprint)})`);
      } else {
        fingerprints.set(record.fingerprint, index);
      }
    }
    if (verdict === "needs_validation") {
      const plan = record.validation_plan ?? {};
      const hasPlan = ["local", "deployment"].some((key) => typeof plan[key] === "string" && plan[key].trim());
      if (!hasPlan) push(`${where}: needs_validation record has no nonempty validation_plan.local or .deployment`);
    }
  });

  if (errors.length) {
    for (const message of errors) console.error(`ERROR: ${message}`);
    if (errors.length === MAX_ERRORS) console.error(`ERROR: output capped at ${MAX_ERRORS} messages`);
    process.exit(1);
  }

  console.log(`findings ok: ${findings.length} records, format and verdict separation valid`);
}

main();
