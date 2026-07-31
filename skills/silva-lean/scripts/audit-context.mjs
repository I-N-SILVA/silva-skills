#!/usr/bin/env node
// silva-lean: audit what your agent setup costs in permanent context, and what it earns.
// Zero deps.
//
//   node audit-context.mjs                      # full audit against a 200k window
//   node audit-context.mjs --window 1000000     # against a 1M window
//   node audit-context.mjs --prune              # print removal commands for dead weight
//   node audit-context.mjs --json               # machine-readable
//
// The core idea: a skill's DESCRIPTION is loaded into every single session (that is the skill
// listing, how the model decides what to load). Only the body is lazy. So an installed skill you
// never use is not free, it is a permanent tax on every session, and it pushes real skills out of
// the listing when the budget truncates.
//
// The honest signal for "do I actually use this" is not a guess: Claude Code records
// skillUsage {usageCount, lastUsedAt} per skill in ~/.claude.json. This reads it.

import { readFileSync, readdirSync, existsSync, statSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : fallback;
};
const WINDOW = Number(flag("--window", 200_000));
const BUDGET = Math.round(WINDOW * 0.01); // Claude Code allots ~1% of context to the skill listing
const PRUNE = argv.includes("--prune");
const JSON_OUT = argv.includes("--json");
const STALE_DAYS = Number(flag("--stale-days", 90));

const tokens = (chars) => Math.round(chars / 4);
const HOME = homedir();
const short = (p) => p.replace(HOME, "~");

// ---------------------------------------------------------------- usage telemetry

function loadUsage() {
  const p = join(HOME, ".claude.json");
  if (!existsSync(p)) return {};
  try {
    return JSON.parse(readFileSync(p, "utf8")).skillUsage ?? {};
  } catch {
    return {};
  }
}

// Usage keys are not always the bare folder name (plugin skills look like "plugin:skill", and
// namespaced ones like "telegram:access"). Match on the trailing segment so a plugin-installed
// skill still resolves to its usage record.
function usageFor(usage, name) {
  if (usage[name]) return usage[name];
  const hit = Object.entries(usage).find(([k]) => k.split(":").pop() === name);
  return hit?.[1];
}

// ---------------------------------------------------------------- skills

function scanSkills(dir) {
  const rows = [];
  const broken = [];
  if (!existsSync(dir)) return { rows, broken };
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".") || name === "_archive") continue;
    const entry = join(dir, name);
    const skillFile = join(entry, "SKILL.md");
    // Dangling symlinks are common: the skills.sh CLI symlinks by default, so removing or
    // moving a source leaves a link that statSync throws on.
    let isDir = false;
    try {
      isDir = statSync(entry).isDirectory();
    } catch {
      broken.push({ name, why: "dangling symlink" });
      continue;
    }
    if (!isDir) continue;
    if (!existsSync(skillFile)) {
      broken.push({ name, why: "no SKILL.md" });
      continue;
    }
    const src = readFileSync(skillFile, "utf8");
    const fm = src.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
    const desc = fm.match(/description:\s*([\s\S]*?)(?:\n[a-zA-Z_-]+:|$)/)?.[1]?.trim() ?? "";
    let linked = false;
    try {
      linked = lstatSync(entry).isSymbolicLink();
    } catch {
      /* ignore */
    }
    rows.push({
      name,
      listing: tokens(desc.length),
      body: tokens(src.length),
      descChars: desc.length,
      linked,
    });
  }
  return { rows, broken };
}

const SCOPES = [
  ["global", join(HOME, ".claude", "skills")],
  ["project", join(process.cwd(), ".claude", "skills")],
];

const usage = loadUsage();
const now = Date.now();
const report = { window: WINDOW, budget: BUDGET, scopes: [], agents: null, mcp: null };

for (const [label, dir] of SCOPES) {
  const { rows, broken } = scanSkills(dir);
  for (const r of rows) {
    const u = usageFor(usage, r.name);
    r.usageCount = u?.usageCount ?? 0;
    r.lastUsedAt = u?.lastUsedAt ?? null;
    r.daysIdle = u?.lastUsedAt ? Math.floor((now - u.lastUsedAt) / 86_400_000) : null;
  }
  rows.sort((a, b) => b.listing - a.listing);
  report.scopes.push({ label, dir, rows, broken, listing: rows.reduce((n, r) => n + r.listing, 0) });
}

// Paying twice for the same skill in both scopes is pure waste and easy to miss.
const globalNames = new Set(report.scopes.find((s) => s.label === "global")?.rows.map((r) => r.name) ?? []);
const dupes = (report.scopes.find((s) => s.label === "project")?.rows ?? []).filter((r) =>
  globalNames.has(r.name)
);

// ---------------------------------------------------------------- agents and MCP

function scanAgents(dir) {
  if (!existsSync(dir)) return null;
  let chars = 0;
  let count = 0;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".md")) continue;
    try {
      chars += statSync(join(dir, name)).size;
      count++;
    } catch {
      /* ignore */
    }
  }
  return { count, tokens: tokens(chars), dir };
}

report.agents = [
  scanAgents(join(HOME, ".claude", "agents")),
  scanAgents(join(process.cwd(), ".claude", "agents")),
].filter(Boolean);

function scanMcp() {
  const p = join(HOME, ".claude.json");
  if (!existsSync(p)) return null;
  try {
    const c = JSON.parse(readFileSync(p, "utf8"));
    const globalServers = Object.keys(c.mcpServers ?? {});
    const projectServers = Object.keys(c.projects?.[process.cwd()]?.mcpServers ?? {});
    return { globalServers, projectServers };
  } catch {
    return null;
  }
}
report.mcp = scanMcp();

// ---------------------------------------------------------------- output

if (JSON_OUT) {
  console.log(JSON.stringify({ ...report, dupes }, null, 2));
  process.exit(0);
}

const grand = report.scopes.reduce((n, s) => n + s.listing, 0);

console.log(`\n  CONTEXT AUDIT  (1% skill listing budget of a ${Math.round(WINDOW / 1000)}k window)\n`);

for (const scope of report.scopes) {
  if (!scope.rows.length && !scope.broken.length) {
    console.log(`  ${scope.label}: nothing installed (${short(scope.dir)})\n`);
    continue;
  }
  console.log(`  ${scope.label.toUpperCase()}  ${short(scope.dir)}`);
  console.log(`  ${"skill".padEnd(30)} ${"listing".padStart(7)} ${"used".padStart(5)} ${"idle".padStart(6)}`);
  for (const r of scope.rows) {
    const idle = r.daysIdle === null ? "never" : `${r.daysIdle}d`;
    const mark = r.usageCount === 0 ? " <- never fired" : r.daysIdle > STALE_DAYS ? " <- stale" : "";
    console.log(
      `  ${r.name.padEnd(30)} ${String(r.listing).padStart(7)} ${String(r.usageCount).padStart(5)} ${idle.padStart(6)}${mark}`
    );
  }
  console.log(`  ${"".padEnd(30)} ${String(scope.listing).padStart(7)} tokens always resident`);
  if (scope.broken.length) {
    console.log(`\n  x ${scope.broken.length} broken: ${scope.broken.map((b) => `${b.name} (${b.why})`).join(", ")}`);
  }
  console.log();
}

if (dupes.length) {
  console.log(`  x installed in BOTH scopes (you pay the listing twice): ${dupes.map((d) => d.name).join(", ")}\n`);
}

for (const a of report.agents) {
  console.log(`  agents: ${a.count} files, ~${a.tokens} tokens of definitions in ${short(a.dir)}`);
}
if (report.mcp) {
  const g = report.mcp.globalServers;
  const p = report.mcp.projectServers;
  console.log(`  mcp servers: ${g.length} global (${g.join(", ") || "none"}), ${p.length} for this project`);
  console.log(`    Each server's TOOL SCHEMAS load into context. This is usually the largest hidden`);
  console.log(`    cost in a setup and the least visible. Enable per project, not globally.`);
}

console.log(`\n  ${"-".repeat(64)}`);
console.log(`  skill listing total : ${grand} tokens`);
console.log(`  budget (1%)         : ~${BUDGET} tokens`);
if (grand > BUDGET) {
  console.log(`  x OVER by ${grand - BUDGET} tokens (${Math.round((grand / BUDGET) * 100)}% of budget).`);
  console.log(`    Past the budget the listing is TRUNCATED, so skills silently stop triggering.`);
} else {
  console.log(`  o within budget (${Math.round((grand / BUDGET) * 100)}% used)`);
}

const deadweight = report.scopes
  .flatMap((s) => s.rows.map((r) => ({ ...r, scope: s.label })))
  .filter((r) => r.usageCount === 0);
const reclaimable = deadweight.reduce((n, r) => n + r.listing, 0);
if (deadweight.length) {
  console.log(
    `\n  ${deadweight.length} skill(s) have never fired, costing ${reclaimable} tokens every session.`
  );
  if (!PRUNE) console.log(`  See the removal commands: node audit-context.mjs --prune`);
}

if (PRUNE) {
  // Print, never execute. Removing an install is a destructive act on the user's machine and
  // the house rule is that anything like that gets confirmed first.
  console.log(`\n  PRUNE PLAN (review, then run the ones you agree with)\n`);
  for (const scope of report.scopes) {
    for (const b of scope.broken) {
      console.log(`    rm -rf ${short(join(scope.dir, b.name))}   # broken: ${b.why}`);
    }
  }
  for (const r of deadweight) {
    const scope = report.scopes.find((s) => s.label === r.scope);
    console.log(`    rm -rf ${short(join(scope.dir, r.name))}   # never fired, ${r.listing} tokens`);
  }
  for (const d of dupes) {
    console.log(`    rm -rf ${short(join(process.cwd(), ".claude", "skills", d.name))}   # duplicate of the global install`);
  }
  console.log(`\n  Nothing was deleted. These are suggestions, not actions.`);
}
console.log();
