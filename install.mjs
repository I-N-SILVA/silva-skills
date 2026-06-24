#!/usr/bin/env node
// silva-skills installer. Copies a skill from this registry into a Claude Code skills dir,
// bundling the shared CONVENTIONS.md so the skill stays self-contained (the spice travels with it).
//
//   node install.mjs list                      # show available skills
//   node install.mjs add <name> [more...]      # install into ~/.claude/skills (global)
//   node install.mjs add <name> --project      # install into ./.claude/skills (this repo)
//   node install.mjs add all                   # install every skill in the registry
//
import { readFileSync, mkdirSync, cpSync, copyFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const ROOT = dirname(fileURLToPath(import.meta.url));
const registry = JSON.parse(readFileSync(join(ROOT, "registry.json"), "utf8"));
const [cmd, ...rest] = process.argv.slice(2);

const names = rest.filter((a) => !a.startsWith("--"));
const project = rest.includes("--project");
const dest = project ? join(process.cwd(), ".claude", "skills") : join(homedir(), ".claude", "skills");

function list() {
  console.log(`silva-skills v${registry.version} — ${registry.skills.length} skills\n`);
  for (const s of registry.skills) console.log(`  ${s.name.padEnd(14)} ${s.blurb}`);
  console.log(`\nadapted, reskinned, and wired to your workflows. See CONVENTIONS.md.`);
}

function add(targets) {
  const wanted = targets.includes("all") ? registry.skills.map((s) => s.name) : targets;
  mkdirSync(dest, { recursive: true });
  for (const name of wanted) {
    const src = join(ROOT, "skills", name);
    if (!existsSync(src)) { console.error(`✗ unknown skill: ${name}`); continue; }
    const out = join(dest, name);
    cpSync(src, out, { recursive: true });
    copyFileSync(join(ROOT, "CONVENTIONS.md"), join(out, "CONVENTIONS.md")); // spice travels with it
    console.log(`✓ ${name} -> ${out.replace(homedir(), "~")}`);
  }
  console.log(`\nDone. Restart Claude Code (or reload skills) to pick them up.`);
}

if (cmd === "list") list();
else if (cmd === "add" && names.length) add(names);
else { console.log("Usage:\n  node install.mjs list\n  node install.mjs add <name> [--project]\n  node install.mjs add all"); process.exit(names.length ? 0 : 1); }
