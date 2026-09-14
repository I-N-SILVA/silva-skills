#!/usr/bin/env node
// Interviews the repo and writes the skeleton of a project-local verification skill, with every
// inference tagged NEEDS CHECK so nothing ships as fact that was actually a guess.
//
// WHY A SCAFFOLD AND NOT A TEMPLATE. Half of this file is observable: the dev command, the port,
// the test runner, whether a browser harness already exists, what the routes are. Hand-writing
// those means retyping what the repo already states, and retyping is where the wrong port comes
// from. The half a script cannot know (what a user actually does, what proves a feature works)
// is left as a tagged blank, deliberately, because a plausible guess there is worse than a hole.
//
//   node scaffold-verify.mjs               write into ./.claude/skills/verify-<repo>/
//   node scaffold-verify.mjs --dry          print what it found, write nothing
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const dry = process.argv.includes("--dry");
const sh = (c, a, ms = 15000) => { try { return execFileSync(c, a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: ms }); } catch { return ""; } };
const root = sh("git", ["rev-parse", "--show-toplevel"]).trim() || process.cwd();
const at = (p) => path.join(root, p);
const has = (p) => fs.existsSync(at(p));
const read = (p) => { try { return fs.readFileSync(at(p), "utf8"); } catch { return ""; } };
const pkg = (() => { try { return JSON.parse(read("package.json")); } catch { return {}; } })();
const scripts = pkg.scripts || {};
const app = (pkg.name || path.basename(root)).replace(/[^a-z0-9-]/gi, "-").toLowerCase();

const TAG = "**NEEDS CHECK**";
const found = [];
const note = (k, v, sure) => { found.push([k, v, sure]); return sure ? v : `${v}   ${TAG}`; };

// Surface. Guessed from what the repo contains, and the guess is labelled as one.
const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
let surface = "unknown";
if (deps.next || has("next.config.mjs") || has("next.config.js")) surface = "web UI (Next.js)";
else if (deps.express || deps.fastify || has("server.ts")) surface = "HTTP service";
else if (pkg.bin) surface = "CLI";
else if (deps.react) surface = "web UI";
else if (has("Package.swift") || has("*.xcodeproj")) surface = "macOS app";
const surfaceLine = note("surface", surface, surface !== "unknown");

// Launch. The repo's own command beats anything invented. deploy:local wins here because a bare
// build against a running start is the failure this stack has already hit.
const launch = scripts["deploy:local"] ? "npm run deploy:local"
  : scripts.dev ? "npm run dev"
  : scripts.start ? "npm start"
  : "unknown";
const launchLine = note("launch", launch, launch !== "unknown");

// Port, straight out of the scripts if it is declared there.
const portMatch = JSON.stringify(scripts).match(/-p\s*(\d{4,5})/);
const port = portMatch ? portMatch[1] : (deps.next ? "3000" : "");
const portLine = note("port", port || "none found", Boolean(portMatch));

// An existing harness always beats a new one. Look before inventing.
const harnesses = [];
if (deps.playwright || deps["@playwright/test"] || has("playwright.config.ts")) harnesses.push("Playwright");
if (deps.vitest || has("vitest.config.ts")) harnesses.push("Vitest");
if (deps.cypress) harnesses.push("Cypress");
if (has(".claude/skills")) {
  for (const d of fs.readdirSync(at(".claude/skills"), { withFileTypes: true })) {
    if (d.isDirectory() && /verify|qa|test/.test(d.name)) harnesses.push(`existing skill .claude/skills/${d.name}`);
  }
}
const harnessLine = note("harness", harnesses.join(", ") || "none, so pick a generic recipe", harnesses.length > 0);

// Routes, which are the first draft of the feature map for a Next app.
const routes = [];
const walk = (dir, depth = 0) => {
  if (depth > 6 || !fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, depth + 1);
    else if (e.name === "page.tsx" || e.name === "page.ts") {
      const rel = path.relative(at("src/app"), path.dirname(p));
      routes.push("/" + rel.split("/").filter((s) => !s.startsWith("(")).join("/"));
    }
  }
};
walk(at("src/app"));
const userRoutes = [...new Set(routes)].filter((r) => !r.startsWith("/api")).sort().slice(0, 30);

const test = scripts.test ? `npm test` : note("test", "no npm test script", false);

console.log(`\n  interview  ${app}\n`);
for (const [k, v, sure] of found) console.log(`  ${sure ? "ok  " : "GUESS"}  ${String(k).padEnd(9)} ${v}`);
console.log(`  ok    routes    ${userRoutes.length} user-facing route(s) found`);
if (dry) { console.log(`\n  --dry, nothing written\n`); process.exit(0); }

const dir = at(`.claude/skills/verify-${app}`);
if (fs.existsSync(dir)) { console.error(`\n  ${path.relative(root, dir)} already exists. Refusing to overwrite a maintained skill.\n  Edit it, or delete it first if it is genuinely stale.\n`); process.exit(1); }
fs.mkdirSync(path.join(dir, "features"), { recursive: true });

const skill = `---
name: verify-${app}
description: Drive the real ${app} app the way a user does and capture evidence that a change works. Use before claiming any change to ${app} is done, when a typecheck passes but nothing has been observed, or when a bug needs reproducing on the real surface. Surface is ${surface}.
---

# verify-${app}

Proof is the real thing behaving. A green typecheck is a precondition, not evidence.

## Launch

\`\`\`bash
cd ${root}
${launchLine}
\`\`\`

${port ? `Ready when \`:${port}\` answers. Check with \`curl -sS -o /dev/null -w "%{http_code}" http://localhost:${port}/\`.` : `Ready when: ${TAG} name the log line, port, or prompt that proves it started.`}

${scripts["deploy:local"] ? "Never run a bare build against a running server. `deploy:local` rebuilds and restarts together, and a build underneath a live `next start` serves stale chunks and blanks the page." : `${TAG} state how to rebuild safely while an instance is running.`}

Teardown: ${TAG} name exactly what to kill, by the pid you started, never by process name.

## Doctor

One read-only check that answers "is this instance worth driving?"

\`\`\`bash
${port ? `lsof -ti tcp:${port}          # is anything serving, and is it ours
curl -sS http://localhost:${port}/api/health 2>/dev/null | head -5` : `${TAG} the read-only liveness check for this app`}
\`\`\`

A wrong-service answer and a dead service look identical from the outside. Check WHAT answered,
not just that something did.

## Drive

Existing harness: ${harnessLine}

${TAG} the real recipe, with real selectors from this repo. Stable handles only: ARIA labels,
data attributes, route paths. Never coordinates, never tab order.

## Evidence

${TAG} what to capture and where it lands.

Standards, which are not optional:
- Exercise the real user path. Not an internal setter, not a test-only endpoint.
- Capture the action and the resulting state, not just the final screen.
- Verify side effects (rows written, files created, messages queued) alongside what is visible.
- A dry run gets verified by observing what it actually skipped, not by trusting its name.

## Cleanup

${TAG} how to tear down what the run created.

Kill what you started, by pid. Cleanup removes instances and scratch state and never the
evidence, which survives at the location named above.

## Contract

\`\`\`bash
${test}
\`\`\`

The suite is the lock. A bug that is fixed but not locked comes back.
`;

fs.writeFileSync(path.join(dir, "SKILL.md"), skill);

const index = `# Feature map for ${app}

The maintained list of what a user can do here. A proof that drives one convenient entry point is
incomplete when this map lists others.

${userRoutes.length ? userRoutes.map((r) => `- \`${r}\`   ${TAG} name the feature and write its file`).join("\n") : `${TAG} list the features. Nothing was auto-detected.`}

Each feature file answers, from the user's point of view: what it is, how to reach it, how to
drive it with the harness, and what observable end state proves it works.
`;
fs.writeFileSync(path.join(dir, "features", "README.md"), index);

console.log(`\n  wrote ${path.relative(root, dir)}/SKILL.md`);
console.log(`  wrote ${path.relative(root, dir)}/features/README.md`);
console.log(`\n  Every ${TAG} is a hole a script cannot fill. Resolve them by looking, not by guessing,`);
console.log(`  then run the skill's own instructions once end to end before calling it done.\n`);
