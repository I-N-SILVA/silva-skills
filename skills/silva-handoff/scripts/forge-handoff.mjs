#!/usr/bin/env node
// silva-handoff: scaffold a durable handoff artifact from live git state. Zero deps.
//
//   node forge-handoff.mjs                       # write ./docs/HANDOFF.md
//   node forge-handoff.mjs --out path/to/x.md    # somewhere else
//   node forge-handoff.mjs --check               # exit 1 if TODO markers remain
//   node forge-handoff.mjs --learnings "text"    # append a lesson to docs/LEARNINGS.md
//   node forge-handoff.mjs --force               # overwrite an existing handoff
//
// The mechanical half (branch, diff stat, uncommitted files, recent commits, test command) is
// generated, because hand-typed repo state is stale the moment it is written. The half only the
// session knows is left as TODO markers, and --check fails while any survive, so a skeleton can
// never be mistaken for a finished handoff.

import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";

const argv = process.argv.slice(2);
const flag = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : undefined;
};
const CHECK = argv.includes("--check");
const FORCE = argv.includes("--force");
const OUT = flag("--out") ?? "docs/HANDOFF.md";
const LEARNING = flag("--learnings");

const TODO = "<!-- TODO:";

function git(...args) {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch {
    return "";
  }
}

function fail(msg) {
  console.error(`\n  x ${msg}\n`);
  process.exit(1);
}

// ------------------------------------------------------------------ --check

if (CHECK) {
  if (!existsSync(OUT)) fail(`no handoff at ${OUT}. Write one: node forge-handoff.mjs`);
  const src = readFileSync(OUT, "utf8");
  const lines = src.split("\n");
  const open = lines
    .map((l, i) => [i + 1, l])
    .filter(([, l]) => l.includes(TODO));
  if (open.length) {
    console.error(`\n  x ${OUT} still has ${open.length} unanswered section(s):\n`);
    for (const [n, l] of open) console.error(`      ${OUT}:${n}  ${l.trim().slice(0, 96)}`);
    console.error(
      `\n    These are the parts a script cannot know and /compact throws away. Fill them in.\n`
    );
    process.exit(1);
  }
  console.log(`\n  o ${OUT} is complete, no TODO markers remain.\n`);
  process.exit(0);
}

// ------------------------------------------------------------------ --learnings

if (LEARNING) {
  const path = "docs/LEARNINGS.md";
  mkdirSync(dirname(path), { recursive: true });
  if (!existsSync(path)) {
    writeFileSync(path, `# Learnings\n\nDurable lessons about the stack. Handoffs expire, these compound.\n`);
  }
  // Dates come from git so the entry is stamped with the repo's own clock, and a run with no
  // commits still gets a sane value.
  const today = git("log", "-1", "--format=%cs") || new Date().toISOString().slice(0, 10);
  appendFileSync(path, `\n- ${today}: ${LEARNING}\n`);
  console.log(`\n  o appended to ${path}:\n      ${LEARNING}\n`);
  console.log(`  If this lesson is real it also deserves a test, so nobody relearns it.\n`);
  process.exit(0);
}

// ------------------------------------------------------------------ write

if (existsSync(OUT) && !FORCE) {
  fail(`${OUT} already exists. Pass --force to overwrite, or --out for a different path.`);
}

if (!git("rev-parse", "--git-dir")) fail("not a git repo, so there is no state to capture");

const branch = git("rev-parse", "--abbrev-ref", "HEAD") || "(detached)";
const stat = git("diff", "--stat") || "(working tree clean)";
const staged = git("diff", "--cached", "--stat");
const untracked = git("ls-files", "--others", "--exclude-standard");
const commits = git("log", "--oneline", "-8");
const stashes = git("stash", "list");
const today = git("log", "-1", "--format=%cs") || new Date().toISOString().slice(0, 10);

// Find the project's own verify command rather than assuming npm test.
let verify = "(no package.json found)";
if (existsSync("package.json")) {
  try {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    const s = pkg.scripts ?? {};
    const picked = ["typecheck", "test", "lint", "build"].filter((k) => s[k]);
    verify = picked.length ? picked.map((k) => `npm run ${k}`).join(" && ") : "(no verify scripts)";
  } catch {
    verify = "(package.json unreadable)";
  }
}

const doc = `# Handoff

**Written:** ${today}
**Branch:** \`${branch}\`
**Verify with:** \`${verify}\`

## State in one line

${TODO} "Compositor renders, export half-wired, blocked on audio sync." Not "worked on the compositor." -->

## Next concrete action

${TODO} A command, or a file and a line number. Not "continue the work." -->

## Why this approach

${TODO} The alternative you rejected and the reason. This is the part /compact loses. -->

## Already ruled out

${TODO} Every dead end, with the symptom that killed it. Without this the next session retries it. -->

## Load-bearing but untested

${TODO} Code the build depends on that has no test. Be honest, this is where the next bug comes from. -->

## Open questions for the user

${TODO} Only what is genuinely blocking. Delete this section if nothing is. -->

---

## Repo state at write time

Generated, do not hand-edit. Re-run the script instead.

### Uncommitted (\`git diff --stat\`)

\`\`\`
${stat}
\`\`\`
${
  staged
    ? `
### Staged (\`git diff --cached --stat\`)

\`\`\`
${staged}
\`\`\`
`
    : ""
}${
  untracked
    ? `
### Untracked

\`\`\`
${untracked}
\`\`\`
`
    : ""
}${
  stashes
    ? `
### Stashes (invisible unless named, so they are named here)

\`\`\`
${stashes}
\`\`\`
`
    : ""
}
### Recent commits

\`\`\`
${commits}
\`\`\`
`;

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, doc);

const todoCount = doc.split("\n").filter((l) => l.includes(TODO)).length;
console.log(`\n  o wrote ${OUT}`);
console.log(`    branch ${branch}, ${untracked ? untracked.split("\n").length : 0} untracked file(s)`);
if (stashes) console.log(`    ! ${stashes.split("\n").length} stash(es) recorded, they are easy to lose`);
console.log(`\n  ${todoCount} section(s) need you. A script cannot know why you chose this approach.`);
console.log(`  Gate it when done: node forge-handoff.mjs --check\n`);
