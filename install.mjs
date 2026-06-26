#!/usr/bin/env node
// silva-skills installer. Copies a skill from this registry into a Claude Code skills dir,
// bundling the shared CONVENTIONS.md so the skill stays self-contained (the spice travels with it).
//
//   node install.mjs list                      # show available skills
//   node install.mjs add <name> [more...]      # install into ~/.claude/skills (global)
//   node install.mjs add <name> --project      # install into ./.claude/skills (this repo)
//   node install.mjs add all                   # install every skill in the registry
//   node install.mjs add <name> --from <url>   # install from a hosted r/ endpoint (no clone)
//
import { readFileSync, mkdirSync, cpSync, copyFileSync, existsSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const ROOT = dirname(fileURLToPath(import.meta.url));
const registry = JSON.parse(readFileSync(join(ROOT, "registry.json"), "utf8"));
const [cmd, ...rest] = process.argv.slice(2);

const fromIdx = rest.indexOf("--from");
const fromUrl = fromIdx >= 0 ? rest[fromIdx + 1] : undefined;
// Positional skill names: drop flags and (only when --from is present) the value that follows it.
const names = rest.filter((a, i) => !a.startsWith("--") && !(fromIdx >= 0 && i === fromIdx + 1));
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

// Remote install from a hosted r/ endpoint. Fetches r/<name>.json, writes the
// files, and drops CONVENTIONS.md alongside so the spice travels.
async function addFromUrl(targets, base) {
  const root = base.replace(/\/+$/, "");
  const index = await (await fetch(`${root}/index.json`)).json();
  const conventions = index.conventionsContent ?? "";
  const wanted = targets.includes("all") ? index.skills.map((s) => s.name) : targets;
  mkdirSync(dest, { recursive: true });
  for (const name of wanted) {
    const res = await fetch(`${root}/${name}.json`);
    if (!res.ok) { console.error(`✗ unknown skill at ${root}: ${name}`); continue; }
    const payload = await res.json();
    const out = join(dest, name);
    for (const file of payload.files) {
      const abs = join(out, file.path);
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, file.content);
    }
    if (conventions) writeFileSync(join(out, "CONVENTIONS.md"), conventions);
    console.log(`✓ ${name} (${payload.fileCount} files) -> ${out.replace(homedir(), "~")}`);
  }
  console.log(`\nDone. Restart Claude Code (or reload skills) to pick them up.`);
}

if (cmd === "list") list();
else if (cmd === "add" && fromUrl) await addFromUrl(names, fromUrl);
else if (cmd === "add" && names.length) add(names);
else { console.log("Usage:\n  node install.mjs list\n  node install.mjs add <name> [--project]\n  node install.mjs add all\n  node install.mjs add <name> --from <url>"); process.exit(names.length ? 0 : 1); }
