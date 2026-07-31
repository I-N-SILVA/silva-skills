#!/usr/bin/env node
// Lint silva-skills against the house rules. Zero deps. Exits non-zero on any error.
//
//   node lint-skill.mjs silva-foo          # one skill
//   node lint-skill.mjs --all              # every skill in the registry
//   node lint-skill.mjs --all --fix        # auto-repair em dashes and smart quotes
//   node lint-skill.mjs --all --quiet      # only show failures
//
// Errors fail the run. Warnings do not.

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname, extname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const HERE = dirname(fileURLToPath(import.meta.url));

const DESCRIPTION_LIMIT = 1024;
const BODY_MIN_LINES = 40;
const BODY_MAX_LINES = 400;

// Phrases that signal the description tells the model when to load the skill. Without at
// least one, the skill is effectively invisible.
const TRIGGER_MARKERS = ["use when", "use this when", "trigger when", "triggers on", "when the user"];

// Text-bearing files worth scanning for house-rule violations. Binary and lockfiles skipped.
const TEXT_EXT = new Set([
  ".md", ".mjs", ".js", ".ts", ".tsx", ".json", ".html", ".css", ".sh", ".txt",
  ".yml", ".yaml", ".kt", ".kts", ".gradle", ".xml", ".pro",
]);
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", ".gradle", "out"]);

// The house rule bans em dashes as PROSE PUNCTUATION, which is always whitespace-flanked.
// Matching the bare codepoint instead was actively harmful: it flagged (and --fix would have
// silently broken) a Kotlin UI placeholder `?: "—"` and the regex in spotify-import.mjs that
// exists to strip em dashes out of scraped titles. proseEmDashes() below is the narrow test.
// Unicode escapes, not literal glyphs, so this file never trips its own checks.
const EM_DASH_ANY = /[\u2014\u2013]/;   // no /g: .test() on a global regex is stateful

// Count and rewrite only the em dashes that act as punctuation. A glyph with no adjacent
// whitespace is a string literal or a regex, never prose, so it is left alone.
function proseEmDashes(text) {
  const hits = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch !== "\u2014" && ch !== "\u2013") continue;
    const left = text[i - 1] ?? "\n";
    const right = text[i + 1] ?? "\n";
    if (/\s/.test(left) || /\s/.test(right)) hits.push(i);
  }
  return hits;
}

function stripProseEmDashes(text) {
  let out = "";
  let i = 0;
  const hits = new Set(proseEmDashes(text));
  while (i < text.length) {
    if (!hits.has(i)) { out += text[i]; i++; continue; }
    // Swallow horizontal whitespace either side, then emit the clause break.
    out = out.replace(/[ \t]+$/, "");
    i++;
    while (i < text.length && /[ \t]/.test(text[i])) i++;
    // At a line end a trailing comma reads better than ", ".
    out += i < text.length && text[i] !== "\n" ? ", " : ",";
  }
  return out;
}

const SMART_QUOTES = /[\u2018\u2019\u201C\u201D]/g; // curly single and double quotes

function findRoot() {
  let dir = HERE;
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(dir, "registry.json"))) return dir;
    dir = dirname(dir);
  }
  console.error("  x could not find registry.json. Run from inside the silva-skills repo.");
  process.exit(1);
}

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, acc);
    else if (TEXT_EXT.has(extname(name))) acc.push(full);
  }
  return acc;
}

// Minimal YAML frontmatter reader. Handles the two keys skills actually use, including
// values that wrap onto continuation lines.
function parseFrontmatter(src) {
  if (!src.startsWith("---")) return null;
  const end = src.indexOf("\n---", 3);
  if (end === -1) return null;
  const block = src.slice(4, end);
  const body = src.slice(end + 4);
  const fm = {};
  let key = null;
  for (const line of block.split("\n")) {
    const m = line.match(/^([a-zA-Z_][\w-]*):\s?(.*)$/);
    if (m) {
      key = m[1];
      fm[key] = m[2];
    } else if (key && line.trim()) {
      fm[key] += " " + line.trim();
    }
  }
  return { fm, body, block };
}

// The `skills` CLI (npx skills add) parses frontmatter with a real YAML parser and SKIPS any
// SKILL.md that throws, silently. An unquoted plain scalar containing ": " reads as a nested
// mapping and blows up with "Nested mappings are not allowed in compact mappings". This cost
// silva-cms and silva-motion their public installability until 2026-07-31. Cheapest fix is to
// keep descriptions as plain single-line scalars (compatible with every parser) and reword the
// colon away, so that is what this check enforces.
function yamlPlainScalarErrors(block) {
  const errors = [];
  for (const line of block.split("\n")) {
    const m = line.match(/^([a-zA-Z_][\w-]*):[ \t]+(.*)$/);
    if (!m) continue;
    const [, key, raw] = m;
    const value = raw.trim();
    if (!value || /^["'>|[{]/.test(value)) continue; // quoted, block scalar, or flow collection
    if (/:[ \t]/.test(value)) {
      errors.push(
        `frontmatter \`${key}\` is an unquoted YAML scalar containing ": ", which real YAML ` +
          `parsers read as a nested mapping. npx skills will skip this file. Reword the colon out.`
      );
    }
  }
  return errors;
}

function lintSkill(root, name, registry, opts) {
  const errors = [];
  const warnings = [];
  const dir = join(root, "skills", name);

  if (!existsSync(dir)) {
    return { name, errors: [`no folder at skills/${name}`], warnings, fixed: 0 };
  }

  const skillPath = join(dir, "SKILL.md");
  if (!existsSync(skillPath)) {
    return { name, errors: ["missing SKILL.md"], warnings, fixed: 0 };
  }

  const src = readFileSync(skillPath, "utf8");
  const parsed = parseFrontmatter(src);

  if (!parsed) {
    errors.push("SKILL.md has no --- frontmatter block, Claude Code will ignore it");
  } else {
    const { fm, body, block } = parsed;

    errors.push(...yamlPlainScalarErrors(block));

    if (!fm.name) errors.push("frontmatter is missing `name`");
    else if (fm.name !== name) errors.push(`frontmatter name "${fm.name}" does not match folder "${name}"`);

    if (!fm.description) {
      errors.push("frontmatter is missing `description`, the skill can never trigger");
    } else {
      if (fm.description.length > DESCRIPTION_LIMIT) {
        errors.push(`description is ${fm.description.length} chars, spec limit is ${DESCRIPTION_LIMIT}`);
      }
      const lower = fm.description.toLowerCase();
      if (!TRIGGER_MARKERS.some((t) => lower.includes(t))) {
        errors.push('description has no trigger phrases. Add: Use when the user says "..."');
      }
      if (!/["\u201C]/.test(fm.description)) {
        warnings.push("description quotes no literal user phrases, triggering will be unreliable");
      }
    }

    const bodyLines = body.trim().split("\n").length;
    if (bodyLines < BODY_MIN_LINES) warnings.push(`body is ${bodyLines} lines, thin enough to be noise`);
    if (bodyLines > BODY_MAX_LINES) warnings.push(`body is ${bodyLines} lines, the model will skim it`);
  }

  // House rules across every text file in the skill folder.
  let fixed = 0;
  const emDashFiles = [];
  const glyphOnlyFiles = [];
  const smartQuoteFiles = [];
  for (const file of walk(dir)) {
    let text = readFileSync(file, "utf8");
    const rel = relative(dir, file);
    const prose = proseEmDashes(text);
    const sq = extname(file) === ".md" ? null : text.match(SMART_QUOTES);

    if (prose.length) emDashFiles.push(`${rel} (${prose.length})`);
    // Em dashes that are not punctuation (a UI placeholder glyph, a regex that strips them)
    // are reported so they stay visible, but they do not fail the run and are never autofixed.
    else if (EM_DASH_ANY.test(text)) glyphOnlyFiles.push(rel);
    if (sq) smartQuoteFiles.push(`${rel} (${sq.length})`);

    if (opts.fix && (prose.length || sq)) {
      // ", " to ", " keeps the clause break the author intended. Only the whitespace-flanked
      // form is touched, so string literals and regexes containing the glyph survive intact.
      text = stripProseEmDashes(text);
      if (extname(file) !== ".md") {
        text = text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
      }
      writeFileSync(file, text);
      fixed += prose.length + (sq?.length ?? 0);
    }
  }
  if (emDashFiles.length && !opts.fix) {
    errors.push(`house rule violated, em dashes as punctuation in: ${emDashFiles.join(", ")}`);
  }
  if (glyphOnlyFiles.length) {
    warnings.push(`em dash glyph present but not as punctuation (allowed): ${glyphOnlyFiles.join(", ")}`);
  }
  if (smartQuoteFiles.length && !opts.fix) {
    warnings.push(`smart quotes in code files (break on paste): ${smartQuoteFiles.join(", ")}`);
  }

  // Scripts must actually parse. A kit that does not run is documentation with extra steps.
  for (const file of walk(dir).filter((f) => f.endsWith(".mjs") || f.endsWith(".js"))) {
    try {
      execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
    } catch (err) {
      errors.push(`syntax error in ${relative(dir, file)}: ${String(err.stderr).split("\n")[0]}`);
    }
  }

  // Registry sync.
  const entry = registry.skills.find((s) => s.name === name);
  if (!entry) {
    errors.push("no registry.json entry, the skill is unlisted and uninstallable");
  } else {
    if (!entry.blurb) errors.push("registry entry has no blurb");
    if (!entry.category) warnings.push("registry entry has no category");
    for (const p of entry.pairsWith ?? []) {
      // Pairs may point at external skills (higgsfield-generate, studio-ui). Only flag
      // dangling silva-* pairs, which are always meant to resolve inside this registry.
      if (p.startsWith("silva-") && !registry.skills.some((s) => s.name === p)) {
        warnings.push(`pairsWith "${p}" does not exist in the registry`);
      }
    }
  }

  return { name, errors, warnings, fixed };
}

function main() {
  const argv = process.argv.slice(2);
  const opts = { fix: argv.includes("--fix"), quiet: argv.includes("--quiet") };
  const all = argv.includes("--all");

  // --stamp-verified "<note>" records that a human or agent actually watched this skill work.
  // It stamps only skills that lint clean, and it is never automatic: a date the linter sets on
  // its own proves nothing about the skill running, which is the opposite of proof of use.
  const stampIdx = argv.indexOf("--stamp-verified");
  const stampNote = stampIdx >= 0 ? argv[stampIdx + 1] : null;
  if (stampIdx >= 0 && (!stampNote || stampNote.startsWith("--"))) {
    console.error('  x --stamp-verified needs a note, e.g. --stamp-verified "browser QA on Lumen Studio"');
    process.exit(1);
  }
  const onDate = argv.indexOf("--verified-on");
  const stampDate =
    onDate >= 0 && argv[onDate + 1] && !argv[onDate + 1].startsWith("--")
      ? argv[onDate + 1]
      : new Date().toISOString().slice(0, 10);

  const named = argv.filter((a, i) => {
    if (a.startsWith("--")) return false;
    if (stampIdx >= 0 && i === stampIdx + 1) return false;
    if (onDate >= 0 && i === onDate + 1) return false;
    return true;
  });

  const root = findRoot();
  const registry = JSON.parse(readFileSync(join(root, "registry.json"), "utf8"));

  let targets;
  if (all) targets = registry.skills.map((s) => s.name);
  else if (named.length) targets = named;
  else {
    console.log("usage: node lint-skill.mjs <name> | --all [--fix] [--quiet]");
    process.exit(1);
  }

  // Folders on disk that the registry never heard of.
  const onDisk = readdirSync(join(root, "skills")).filter((n) =>
    statSync(join(root, "skills", n)).isDirectory()
  );
  const unregistered = onDisk.filter((n) => !registry.skills.some((s) => s.name === n));

  const results = targets.map((n) => lintSkill(root, n, registry, opts));
  let errorCount = 0;
  let warnCount = 0;
  let fixedCount = 0;

  for (const r of results) {
    errorCount += r.errors.length;
    warnCount += r.warnings.length;
    fixedCount += r.fixed;
    const clean = !r.errors.length && !r.warnings.length;
    if (clean && opts.quiet) continue;
    const mark = r.errors.length ? "x" : r.warnings.length ? "!" : "o";
    console.log(`\n  ${mark} ${r.name}`);
    for (const e of r.errors) console.log(`      ERROR  ${e}`);
    for (const w of r.warnings) console.log(`      warn   ${w}`);
    if (r.fixed) console.log(`      fixed  ${r.fixed} character(s)`);
  }

  // Registry drift is an ERROR in --all mode, not a warning. The hard rule says every skill on
  // disk is registered; a rule that only prints a warning is a preference. This is what CI gates.
  if (all && unregistered.length) {
    console.log(`\n  x unregistered folders in skills/: ${unregistered.join(", ")}`);
    console.log(`      Register each: node skills/silva-skillsmith/scripts/forge-skill.mjs \\`);
    console.log(`        --name <n> --category <c> --blurb "..." --entry-only`);
    console.log(`      Or delete the folder. Drift is how skills get lost.`);
    errorCount += unregistered.length;
  }

  // Registry entries pointing at folders that no longer exist: the other direction of drift.
  if (all) {
    const ghosts = registry.skills.filter((s) => !onDisk.includes(s.name)).map((s) => s.name);
    if (ghosts.length) {
      console.log(`\n  x registry entries with no skills/ folder: ${ghosts.join(", ")}`);
      errorCount += ghosts.length;
    }
  }

  if (all) {
    const verified = registry.skills.filter((s) => s.lastVerified);
    console.log(
      `\n  proof of use: ${verified.length}/${registry.skills.length} skills carry a lastVerified stamp`
    );
    if (verified.length < registry.skills.length) {
      const missing = registry.skills.filter((s) => !s.lastVerified).map((s) => s.name);
      console.log(`      unverified: ${missing.join(", ")}`);
      console.log(`      Stamp one after you watch it fire: --stamp-verified "<how you proved it>"`);
    }
  }

  if (stampNote) {
    const clean = results.filter((r) => !r.errors.length).map((r) => r.name);
    const dirty = results.filter((r) => r.errors.length).map((r) => r.name);
    for (const s of registry.skills) {
      if (!clean.includes(s.name)) continue;
      s.lastVerified = stampDate;
      s.verifiedBy = stampNote;
    }
    writeFileSync(join(root, "registry.json"), JSON.stringify(registry, null, 2) + "\n");
    console.log(`\n  stamped lastVerified=${stampDate} on: ${clean.join(", ") || "(none)"}`);
    if (dirty.length) console.log(`  not stamped (lint errors): ${dirty.join(", ")}`);
  }

  console.log(
    `\n  ${results.length} skill(s): ${errorCount} error(s), ${warnCount} warning(s)` +
      (opts.fix ? `, ${fixedCount} char(s) fixed` : "") +
      "\n"
  );
  process.exit(errorCount > 0 ? 1 : 0);
}

main();
