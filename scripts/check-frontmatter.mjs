#!/usr/bin/env node
// Verify every skills/<name>/SKILL.md has frontmatter that a REAL YAML parser accepts.
//
//   node scripts/check-frontmatter.mjs
//
// Why this exists as a separate check from lint-skill.mjs: `npx skills add` (the standard
// installer at skills.sh) parses frontmatter with the `yaml` package and SILENTLY SKIPS any
// SKILL.md that throws. On 2026-07-31 that was silva-cms and silva-motion, both invisible to
// every public installer, and nothing in the repo noticed. lint-skill.mjs uses a hand-rolled
// reader that is deliberately forgiving, so it can never be the authority on what real YAML
// accepts. This can.
//
// Uses the `yaml` package when it is present (CI installs it with --no-save). With no deps
// available it falls back to a STRICT subset validator, which rejects anything it cannot prove
// safe rather than guessing. Strict-mode failures are real failures: SKILL.md frontmatter has no
// reason to use anything fancier than plain single-line scalars and quoted strings.

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SKILLS = join(ROOT, "skills");

let parse = null;
let mode = "strict-subset";
try {
  ({ parse } = await import("yaml"));
  mode = "yaml package";
} catch {
  // no dep available, strict subset it is
}

// Strict subset: `key: value` per line, continuation lines indented. Value must be a plain
// scalar with no ": " (which YAML reads as a nested mapping), or a fully quoted string.
function strictParse(block) {
  const out = {};
  let key = null;
  for (const raw of block.split("\n")) {
    if (!raw.trim() || raw.trimStart().startsWith("#")) continue;
    const m = raw.match(/^([A-Za-z_][\w-]*):[ \t]*(.*)$/);
    if (m) {
      key = m[1];
      const value = m[2].trim();
      if (value && !/^["']/.test(value) && /:[ \t]/.test(value)) {
        throw new Error(`\`${key}\` is an unquoted scalar containing ": ", YAML reads that as a nested mapping`);
      }
      if (/^[>|]/.test(value)) {
        throw new Error(`\`${key}\` uses a block scalar. Keep frontmatter to plain single-line scalars.`);
      }
      out[key] = value.replace(/^["'](.*)["']$/, "$1");
    } else if (/^[ \t]+\S/.test(raw) && key) {
      out[key] += " " + raw.trim();
    } else {
      throw new Error(`cannot parse frontmatter line: ${JSON.stringify(raw)}`);
    }
  }
  return out;
}

const failures = [];
let clean = 0;

for (const name of readdirSync(SKILLS).sort()) {
  const dir = join(SKILLS, name);
  if (!statSync(dir).isDirectory()) continue;
  const file = join(dir, "SKILL.md");

  if (!existsSync(file)) {
    failures.push([name, "no SKILL.md"]);
    continue;
  }

  const src = readFileSync(file, "utf8");
  const m = src.match(/^---\n([\s\S]*?)\n---/);
  if (!m) {
    failures.push([name, "no --- frontmatter block, every agent will ignore this file"]);
    continue;
  }

  let fm;
  try {
    fm = parse ? parse(m[1]) : strictParse(m[1]);
  } catch (err) {
    failures.push([name, `YAML parse error, npx skills will skip it: ${err.message.split("\n")[0]}`]);
    continue;
  }

  if (!fm || typeof fm !== "object") {
    failures.push([name, "frontmatter did not parse to a mapping"]);
    continue;
  }
  if (!fm.name) failures.push([name, "frontmatter is missing `name`"]);
  else if (fm.name !== name) failures.push([name, `frontmatter name "${fm.name}" does not match the folder`]);
  else if (!fm.description) failures.push([name, "frontmatter is missing `description`, it can never trigger"]);
  else clean++;
}

console.log(`\n  frontmatter check (${mode})`);
for (const [name, why] of failures) console.log(`      x ${name}: ${why}`);
console.log(`\n  ${clean} clean, ${failures.length} broken\n`);

process.exit(failures.length ? 1 : 0);
