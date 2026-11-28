#!/usr/bin/env node
// Portable skill validator: checks frontmatter keys, name==folder, description/body budgets, and relative links.
import fs from 'node:fs';
import path from 'node:path';

const SPEC_KEYS = new Set(['name', 'description', 'license', 'allowed-tools', 'metadata', 'compatibility']);
const skillDir = process.argv[2];
if (!skillDir) {
  console.error('Usage: node scripts/check-skill.mjs <path/to/skill-dir>');
  process.exit(2);
}

const skillFile = path.join(skillDir, 'SKILL.md');
if (!fs.existsSync(skillFile)) {
  console.error(`Missing ${skillFile}`);
  process.exit(1);
}

const raw = fs.readFileSync(skillFile, 'utf8');
const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
const errors = [];
if (!fmMatch) {
  errors.push('Missing YAML frontmatter delimited by ---');
} else {
  const fm = fmMatch[1];
  const keys = [...fm.matchAll(/^([a-zA-Z0-9_-]+):/gm)].map((m) => m[1]);
  for (const k of keys) {
    if (!SPEC_KEYS.has(k)) errors.push(`Non-spec frontmatter key: ${k}`);
  }
  const nameMatch = fm.match(/^name:\s*(.+)$/m);
  const folder = path.basename(path.resolve(skillDir));
  const name = nameMatch ? nameMatch[1].trim().replace(/^['"]|['"]$/g, '') : '';
  if (name !== folder) errors.push(`Frontmatter name "${name}" !== folder "${folder}"`);
  const descMatch = fm.match(/^description:\s*\|?\r?\n?([\s\S]*?)(?=^\w+:|$)/m);
  const desc = descMatch ? descMatch[1].trim() : '';
  if (!desc) errors.push('Missing description');
  if (/[<>]/.test(desc)) errors.push('Description contains forbidden < or > characters');
  if (desc.length > 1024) errors.push(`Description length ${desc.length} exceeds 1024 chars`);
}

const approxTokens = Math.ceil(raw.length / 4);
for (const m of raw.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
  const target = m[1].split('#')[0];
  if (!target || /^https?:\/\//i.test(target) || target.startsWith('mailto:')) continue;
  const resolved = path.resolve(skillDir, target);
  if (!fs.existsSync(resolved)) errors.push(`Broken relative link: ${target}`);
}

console.log(`Checked ${skillFile} (~${approxTokens} tokens, ${errors.length} error(s))`);
if (errors.length) {
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
