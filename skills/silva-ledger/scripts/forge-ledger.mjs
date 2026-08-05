#!/usr/bin/env node
// FORGE LEDGER. Turns the git state a session actually produced into a GitHub session-log issue plus
// one issue per next task, and keeps re-runs idempotent.
//
//   node scripts/forge-ledger.mjs                 # dry run, prints exactly what it would create
//   node scripts/forge-ledger.mjs --apply         # create/update on GitHub (the gate)
//   node scripts/forge-ledger.mjs --since <ref>   # commit range start (default: the merge-base with the default branch)
//   node scripts/forge-ledger.mjs --next "a" --next "b"   # add next tasks by hand
//   node scripts/forge-ledger.mjs --status        # what exists on GitHub for this session already
//
// WHY A SCRIPT AND NOT A PROMPT: the mechanical half of a work record (which commits, which files,
// which tests, what is still uncommitted) is stale the moment it is hand-typed, and an agent asked to
// summarise its own session will confidently invent a tidier version of it. Everything here is read
// from git and gh. The judgement half (why, what was ruled out, what is next) is what the SKILL.md
// interrogation is for, and it arrives through --next and the handover file, never invented here.
//
// ZERO DEPS on purpose: node + git + gh, nothing to install.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const argv = process.argv.slice(2);
const has = (n) => argv.includes(`--${n}`);
const arg = (n, d = "") => { const i = argv.indexOf(`--${n}`); return i > -1 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const argAll = (n) => argv.reduce((out, a, i) => (a === `--${n}` && argv[i + 1] && !argv[i + 1].startsWith("--") ? [...out, argv[i + 1]] : out), []);

const APPLY = has("apply");
const ROOT = process.cwd();

function sh(bin, args, opts = {}) {
  return execFileSync(bin, args, { cwd: ROOT, encoding: "utf8", maxBuffer: 32 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"], ...opts }).trim();
}
function shSafe(bin, args, fallback = "") {
  try { return sh(bin, args); } catch { return fallback; }
}

// --- preflight -----------------------------------------------------------------------------------
// Each of these failures has a specific fix, so say which one rather than "gh failed".
function preflight() {
  const problems = [];
  if (!shSafe("git", ["rev-parse", "--is-inside-work-tree"])) problems.push("not a git repository");
  try { sh("gh", ["--version"]); } catch { problems.push("gh CLI not installed (brew install gh)"); }
  const auth = shSafe("gh", ["auth", "status"], "");
  if (!/Logged in/.test(auth)) problems.push("gh not authenticated (gh auth login)");
  if (!/'repo'|\brepo\b/.test(auth)) problems.push("gh token is missing the 'repo' scope (gh auth refresh -s repo)");
  const repo = shSafe("gh", ["repo", "view", "--json", "nameWithOwner,hasIssuesEnabled"], "");
  if (!repo) problems.push("no GitHub remote resolved for this directory");
  else {
    try {
      const j = JSON.parse(repo);
      if (!j.hasIssuesEnabled) problems.push(`issues are disabled on ${j.nameWithOwner} (enable them in repo settings)`);
    } catch { problems.push("could not parse gh repo view output"); }
  }
  return problems;
}

// --- git state -----------------------------------------------------------------------------------

function defaultBranch() {
  const j = shSafe("gh", ["repo", "view", "--json", "defaultBranchRef"], "");
  try { return JSON.parse(j).defaultBranchRef.name; } catch { return "main"; }
}

function gitState() {
  const branch = shSafe("git", ["rev-parse", "--abbrev-ref", "HEAD"], "HEAD");
  const base = defaultBranch();
  // Default range: everything on this branch that is not on the default branch. That is exactly "the
  // work of this branch", which is almost always what a session produced. Falls back to the last 20
  // commits when the branch IS the default branch (no merge-base to anchor to).
  let since = arg("since");
  if (!since) {
    const mb = shSafe("git", ["merge-base", "HEAD", `origin/${base}`]) || shSafe("git", ["merge-base", "HEAD", base]);
    since = branch === base || !mb ? shSafe("git", ["rev-parse", "HEAD~20"], "") : mb;
  }
  const range = since ? `${since}..HEAD` : "HEAD";
  const commits = shSafe("git", ["log", "--no-merges", "--pretty=%h\t%s", range])
    .split("\n").filter(Boolean).map((l) => { const [sha, ...rest] = l.split("\t"); return { sha, subject: rest.join("\t") }; });
  const stat = shSafe("git", ["diff", "--shortstat", range]);
  const files = shSafe("git", ["diff", "--name-only", range]).split("\n").filter(Boolean);
  const dirty = shSafe("git", ["status", "--porcelain"]).split("\n").filter(Boolean);
  const pushed = shSafe("git", ["rev-parse", "--abbrev-ref", "@{u}"], "");
  const unpushed = pushed ? shSafe("git", ["log", "--oneline", `${pushed}..HEAD`]).split("\n").filter(Boolean).length : commits.length;
  return { branch, base, since, range, commits, stat, files, dirty, pushed, unpushed };
}

// --- local artifacts -----------------------------------------------------------------------------
// The judgement half of the record already exists on disk if the session did its job. Read it, do not
// regenerate it: a model asked to re-summarise its own work writes something tidier and less true.

function newestLearning() {
  for (const rel of ["docs/LEARNINGS.md", "LEARNINGS.md"]) {
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p)) continue;
    const text = fs.readFileSync(p, "utf8");
    // Sections are "## " headed and newest-last in this codebase's convention.
    const parts = text.split(/^## /m).filter(Boolean);
    if (parts.length < 2) continue;
    return { file: rel, body: `## ${parts[parts.length - 1].trim()}` };
  }
  return null;
}

// Next tasks come from real markers, never from imagination. Three sources, in priority order:
//   1. --next flags (the session author being explicit)
//   2. unresolved TODO markers in docs/HANDOFF.md (what silva-handoff deliberately left open)
//   3. "## Next" / "## Open threads" sections in HANDOFF.md or the newest learning
function nextTasks() {
  const out = argAll("next").map((title) => ({ title, source: "--next" }));
  const p = path.join(ROOT, "docs", "HANDOFF.md");
  if (fs.existsSync(p)) {
    const text = fs.readFileSync(p, "utf8");
    for (const m of text.matchAll(/<!--\s*TODO:\s*([^>]+?)\s*-->/g)) {
      const title = m[1].replace(/\s+/g, " ").trim();
      if (title.length > 8) out.push({ title, source: "HANDOFF.md TODO" });
    }
    const section = text.match(/^##+\s*(?:Next|Open threads|Next steps)\b[^\n]*\n([\s\S]*?)(?=\n##|\s*$)/im);
    if (section) {
      for (const line of section[1].split("\n")) {
        const t = line.replace(/^\s*[-*]\s*\[?[ xX]?\]?\s*/, "").trim();
        if (t.length > 8 && !t.startsWith("<!--")) out.push({ title: t, source: "HANDOFF.md next" });
      }
    }
  }
  // Dedupe by normalised title, keeping the highest-priority source.
  const seen = new Set();
  return out.filter((t) => { const k = norm(t.title); if (seen.has(k)) return false; seen.add(k); return true; });
}

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// --- GitHub ---------------------------------------------------------------------------------------

const MARKER = (id) => `<!-- silva-ledger:${id} -->`;

function ghJson(args, fallback) {
  try { return JSON.parse(sh("gh", args)); } catch { return fallback; }
}

function findByMarker(marker) {
  // Searching the body is the only reliable idempotency key: titles get edited, numbers are unknown on
  // a fresh run, and a date alone collides when two sessions land on one day.
  const list = ghJson(["issue", "list", "--state", "all", "--limit", "60", "--json", "number,title,body,state"], []);
  return list.find((i) => String(i.body || "").includes(marker)) || null;
}

function openIssueTitles() {
  return ghJson(["issue", "list", "--state", "open", "--limit", "100", "--json", "number,title"], [])
    .map((i) => ({ number: i.number, key: norm(i.title), title: i.title }));
}

function ensureLabel(name, color, desc) {
  // Idempotent by design: gh exits non-zero when the label exists, which is not an error here.
  try { sh("gh", ["label", "create", name, "--color", color, "--description", desc]); return "created"; }
  catch { return "exists"; }
}

// --- render ---------------------------------------------------------------------------------------

function renderLedger(g, learning, tasks, sessionId) {
  const L = [];
  L.push(MARKER(sessionId));
  L.push("");
  L.push(`Branch \`${g.branch}\` against \`${g.base}\`. Range \`${g.range.slice(0, 40)}\`.`);
  L.push("");
  L.push("## What shipped");
  if (!g.commits.length) L.push("_No commits in range. This session was investigation or uncommitted work only._");
  for (const c of g.commits) L.push(`- \`${c.sha}\` ${c.subject}`);
  L.push("");
  if (g.stat) { L.push(`**Diff:** ${g.stat}`); L.push(""); }
  if (g.files.length) {
    L.push(`<details><summary>${g.files.length} files touched</summary>`);
    L.push("");
    for (const f of g.files.slice(0, 200)) L.push(`- \`${f}\``);
    if (g.files.length > 200) L.push(`- ... and ${g.files.length - 200} more`);
    L.push("");
    L.push("</details>");
    L.push("");
  }
  // Stated plainly because it is the single most useful fact for whoever picks this up, and the easiest
  // to lose: work that exists only on one laptop.
  L.push("## State");
  L.push(`- Unpushed commits: **${g.unpushed}**`);
  L.push(`- Uncommitted paths: **${g.dirty.length}**`);
  if (g.dirty.length) {
    L.push("");
    L.push(`<details><summary>Uncommitted</summary>`);
    L.push("");
    for (const d of g.dirty.slice(0, 100)) L.push(`- \`${d}\``);
    if (g.dirty.length > 100) L.push(`- ... and ${g.dirty.length - 100} more`);
    L.push("");
    L.push("</details>");
  }
  L.push("");
  if (learning) {
    L.push(`## Learned (from \`${learning.file}\`)`);
    L.push("");
    L.push(learning.body.length > 6000 ? `${learning.body.slice(0, 6000)}\n\n_(truncated, see the file)_` : learning.body);
    L.push("");
  }
  if (tasks.length) {
    L.push("## Next");
    for (const t of tasks) L.push(`- [ ] ${t.title}`);
    L.push("");
    L.push("_Each of these is filed as its own issue and linked back here._");
    L.push("");
  }
  L.push("---");
  L.push("_Recorded by `silva-ledger`. Re-running updates this issue in place rather than opening another._");
  return L.join("\n");
}

function renderTask(t, sessionId, ledgerNumber) {
  return [
    MARKER(`${sessionId}:task:${norm(t.title).slice(0, 60)}`),
    "",
    t.title,
    "",
    `Source: ${t.source}`,
    ledgerNumber ? `Session log: #${ledgerNumber}` : "",
    "",
    "---",
    "_Filed by `silva-ledger`. Not auto-closed: close it when it is actually done._",
  ].filter((l) => l !== null).join("\n");
}

// --- main -----------------------------------------------------------------------------------------

const problems = preflight();
if (problems.length) {
  console.error("Cannot record a ledger yet:");
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

const g = gitState();
const learning = newestLearning();
const tasks = nextTasks();
// The session id anchors idempotency. Branch plus the range start is stable across re-runs of the same
// session and distinct between two sessions on the same day, which a date alone is not.
const sessionId = arg("id") || `${g.branch}@${(g.since || "head").slice(0, 7)}`;
const marker = MARKER(sessionId);
const title = arg("title") || `Session log: ${g.branch} (${new Date().toISOString().slice(0, 10)})`;

if (has("status")) {
  const existing = findByMarker(marker);
  console.log(`session id : ${sessionId}`);
  console.log(`ledger     : ${existing ? `#${existing.number} (${existing.state})` : "not recorded yet"}`);
  console.log(`commits    : ${g.commits.length} | unpushed ${g.unpushed} | uncommitted ${g.dirty.length}`);
  console.log(`next tasks : ${tasks.length}`);
  process.exit(0);
}

const body = renderLedger(g, learning, tasks, sessionId);
const existing = findByMarker(marker);
const openTitles = openIssueTitles();
const toFile = tasks.filter((t) => {
  const hit = openTitles.find((o) => o.key === norm(t.title) || o.key.includes(norm(t.title)) || norm(t.title).includes(o.key));
  if (hit) { t.duplicateOf = hit.number; return false; }
  return true;
});

if (!APPLY) {
  console.log(`DRY RUN. Nothing was created. Re-run with --apply to write to GitHub.\n`);
  console.log(`${existing ? `UPDATE issue #${existing.number}` : "CREATE issue"}: ${title}`);
  console.log("-".repeat(72));
  console.log(body);
  console.log("-".repeat(72));
  console.log(`\n${toFile.length} next-task issue(s) would be created:`);
  for (const t of toFile) console.log(`  + ${t.title}   (${t.source})`);
  const dupes = tasks.filter((t) => t.duplicateOf);
  for (const t of dupes) console.log(`  = skipped, already open as #${t.duplicateOf}: ${t.title}`);
  if (!tasks.length) console.log("  (none found. Pass --next \"...\" or leave TODO markers in docs/HANDOFF.md)");
  process.exit(0);
}

ensureLabel("session-log", "5319e7", "A recorded work session");
ensureLabel("next-task", "0e8a16", "Filed from a session log as the next thing to do");

let ledgerNumber;
if (existing) {
  sh("gh", ["issue", "edit", String(existing.number), "--body", body, "--add-label", "session-log"]);
  ledgerNumber = existing.number;
  console.log(`updated #${ledgerNumber}`);
} else {
  const url = sh("gh", ["issue", "create", "--title", title, "--body", body, "--label", "session-log"]);
  ledgerNumber = (url.match(/\/(\d+)\s*$/) || [])[1];
  console.log(`created ${url}`);
}

for (const t of toFile) {
  try {
    const url = sh("gh", ["issue", "create", "--title", t.title.slice(0, 240), "--body", renderTask(t, sessionId, ledgerNumber), "--label", "next-task"]);
    console.log(`  filed ${url}`);
  } catch (e) {
    console.error(`  could not file "${t.title.slice(0, 60)}": ${String(e.message || e).split("\n")[0]}`);
  }
}
for (const t of tasks.filter((x) => x.duplicateOf)) console.log(`  skipped (already #${t.duplicateOf}): ${t.title.slice(0, 60)}`);
