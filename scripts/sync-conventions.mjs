#!/usr/bin/env node
// Copy the root CONVENTIONS.md into every skills/<name>/ folder so the spice travels through
// ANY installer, not just install.mjs. Zero deps.
//
//   node scripts/sync-conventions.mjs           # write the copies
//   node scripts/sync-conventions.mjs --check   # exit 1 if any copy is missing or stale (CI)
//
// Why the copies are committed rather than generated at install time: every silva-skill opens
// with "Read CONVENTIONS.md first", and the standard public installer
// (`npx skills add I-N-SILVA/silva-skills --skill <name>`) copies the skill FOLDER. Verified
// 2026-07-31: it delivers nested files (scripts/ came through) but obviously cannot invent a file
// that only exists at the repo root. So without these copies, every public install ships a skill
// whose first instruction points at a file that is not there, and silently loses the Rex voice,
// the no-em-dash rule, the two-worlds wall, and the default stack.
//
// install.mjs also copies CONVENTIONS.md at install time. That stays, and it is idempotent.

import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SRC = join(ROOT, "CONVENTIONS.md");
const CHECK = process.argv.includes("--check");

if (!existsSync(SRC)) {
  console.error("\n  x no CONVENTIONS.md at the repo root\n");
  process.exit(1);
}

const canonical = readFileSync(SRC, "utf8");
const skillsDir = join(ROOT, "skills");

const stale = [];
const missing = [];
let written = 0;

for (const name of readdirSync(skillsDir).sort()) {
  const dir = join(skillsDir, name);
  if (!statSync(dir).isDirectory()) continue;
  const target = join(dir, "CONVENTIONS.md");

  if (!existsSync(target)) {
    missing.push(name);
    if (!CHECK) {
      writeFileSync(target, canonical);
      written++;
    }
    continue;
  }
  if (readFileSync(target, "utf8") !== canonical) {
    stale.push(name);
    if (!CHECK) {
      writeFileSync(target, canonical);
      written++;
    }
  }
}

if (CHECK) {
  if (missing.length || stale.length) {
    console.error(`\n  x CONVENTIONS.md is out of sync\n`);
    if (missing.length) console.error(`      missing in: ${missing.join(", ")}`);
    if (stale.length) console.error(`      stale in:   ${stale.join(", ")}`);
    console.error(`\n    Fix: node scripts/sync-conventions.mjs\n`);
    process.exit(1);
  }
  console.log(`\n  o CONVENTIONS.md is in sync across every skill\n`);
  process.exit(0);
}

console.log(`\n  o synced CONVENTIONS.md into ${written} skill folder(s)`);
if (missing.length) console.log(`      added to:   ${missing.join(", ")}`);
if (stale.length) console.log(`      refreshed:  ${stale.join(", ")}`);
if (!written) console.log(`      already in sync, nothing to do`);
console.log();
