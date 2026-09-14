#!/usr/bin/env node
// Sets up N isolated git worktrees for a bakeoff, prints the exact launch command per lane, and
// tears them all down afterwards. Zero dependencies.
//
// WHY WORKTREES. Two agents writing the same checkout is not parallelism, it is a race with a
// merge conflict at the end. A worktree gives each lane its own directory and its own branch off
// the same HEAD, so the candidates are genuinely independent and diffable against each other.
//
//   node arena-setup.mjs <slug> --lanes 4     create and print launch commands
//   node arena-setup.mjs <slug> --status      what exists right now
//   node arena-setup.mjs <slug> --clean       remove the worktrees and their branches
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const argv = process.argv.slice(2);
const slug = (argv.find((a) => !a.startsWith("--")) || "").replace(/[^a-z0-9-]/gi, "-").toLowerCase();
const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? (argv[i + 1] ?? true) : d; };
if (!slug) { console.error("usage: arena-setup.mjs <slug> [--lanes 4] [--status] [--clean]"); process.exit(2); }

const git = (args, opts = {}) => execFileSync("git", args, { encoding: "utf8", ...opts }).trim();
const tryGit = (args) => { try { return git(args); } catch (e) { return { err: String(e.stderr || e.message).trim() }; } };

let root;
try { root = git(["rev-parse", "--show-toplevel"]); }
catch { console.error("not a git repository, and an arena needs one to isolate lanes"); process.exit(1); }

const repo = path.basename(root);
const base = path.join(os.homedir(), ".arena", `${repo}-${slug}`);

// Each lane is named after the CLI that will drive it, so `git worktree list` reads as the panel.
// Defaults are the four signed in on this machine. Override with --providers a,b,c.
const DEFAULT = ["claude", "codex", "grok", "gemini"];
const LAUNCH = {
  claude: (dir, p) => `cd ${dir} && claude -p "$(cat ${p})"`,
  codex:  (dir, p) => `cd ${dir} && codex exec "$(cat ${p})"`,
  grok:   (dir, p) => `cd ${dir} && grok -p "$(cat ${p})"`,
  gemini: (dir, p) => `cd ${dir} && gemini -p "$(cat ${p})"`,
};

const providers = String(flag("--providers", "")).split(",").map((s) => s.trim()).filter(Boolean);
const n = Number(flag("--lanes", providers.length || 4));
const lanes = (providers.length ? providers : DEFAULT).slice(0, n);

const dirFor = (lane, i) => path.join(base, `${i + 1}-${lane}`);
const branchFor = (lane, i) => `arena/${slug}/${i + 1}-${lane}`;

if (argv.includes("--clean")) {
  let removed = 0;
  for (let i = 0; i < DEFAULT.length + 4; i++) {
    for (const lane of [...new Set([...DEFAULT, ...providers])]) {
      const d = dirFor(lane, i), b = branchFor(lane, i);
      if (fs.existsSync(d)) { tryGit(["-C", root, "worktree", "remove", "--force", d]); removed++; }
      tryGit(["-C", root, "branch", "-D", b]);
    }
  }
  tryGit(["-C", root, "worktree", "prune"]);
  try { fs.rmSync(base, { recursive: true, force: true }); } catch {}
  console.log(`\n  removed ${removed} worktree(s) under ${base}\n`);
  process.exit(0);
}

if (argv.includes("--status")) {
  console.log(`\n  arena ${slug} in ${repo}\n`);
  const list = tryGit(["-C", root, "worktree", "list"]);
  const rows = String(list).split("\n").filter((l) => l.includes(`arena/${slug}`) || l.includes(`${repo}-${slug}`));
  if (!rows.length) console.log("  nothing set up\n");
  else { for (const r of rows) console.log(`  ${r}`); console.log(); }
  process.exit(0);
}

// The prompt file is written once and read by every lane, so the contract really is identical.
// A prompt retyped per lane is four slightly different prompts and the comparison is worthless.
fs.mkdirSync(base, { recursive: true });
const promptFile = path.join(base, "PROMPT.md");
const rubricFile = path.join(base, "RUBRIC.md");
if (!fs.existsSync(promptFile)) {
  fs.writeFileSync(promptFile, `# Task\n\n<!-- Every lane reads THIS file verbatim. Whatever you leave out, you leave out four times. -->\n\nProduce: \n\nGrounding (paths, not pastes): \n\nConstraints: \n\nReturn the artifact plus a short rationale naming what you considered and rejected.\n`);
}
if (!fs.existsSync(rubricFile)) {
  fs.writeFileSync(rubricFile, `# Rubric\n\n<!-- Fill this in BEFORE launching. The candidates never see it. It is the judge's tool.\n     Skipping it means you pick whichever candidate reads nicest. -->\n\n1. \n2. \n3. \n`);
}

const head = git(["-C", root, "rev-parse", "--short", "HEAD"]);
const made = [];
for (let i = 0; i < lanes.length; i++) {
  const lane = lanes[i], d = dirFor(lane, i), b = branchFor(lane, i);
  if (fs.existsSync(d)) { made.push([lane, d, "already there"]); continue; }
  const r = tryGit(["-C", root, "worktree", "add", "-b", b, d, "HEAD"]);
  made.push([lane, d, r.err ? `FAILED: ${r.err.split("\n")[0]}` : "created"]);
}

console.log(`\n  arena ${slug}  ${repo} @ ${head}\n`);
for (const [lane, d, state] of made) console.log(`  ${lane.padEnd(8)} ${state.padEnd(14)} ${d}`);
console.log(`\n  1. Write the task:    ${promptFile}`);
console.log(`  2. Write the rubric:  ${rubricFile}   (before launching, not after)`);
console.log(`\n  3. Launch every lane at once, backgrounded:\n`);
for (const [lane, d, state] of made) {
  if (state.startsWith("FAILED")) continue;
  const cmd = (LAUNCH[lane] || LAUNCH.claude)(d, promptFile);
  console.log(`     ${cmd}`);
}
console.log(`\n  Claude's lane runs better as a native subagent than through the CLI, so prefer that`);
console.log(`  one inside Claude Code and shell out only for the others.`);
console.log(`\n  4. Judge, pick, graft, verify. Then: node arena-setup.mjs ${slug} --clean\n`);
