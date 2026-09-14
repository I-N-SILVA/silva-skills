#!/usr/bin/env node
// Finds the consumers of a diff that a type checker and an import graph both miss, because the
// reference is a STRING: a config filename read at runtime, a route fetched by path, a launchd
// plist pointing at a script, a routine named in a schedule.
//
// WHY. Every silent failure in this stack so far has been one of these. A config key renamed and
// a routine quietly reading undefined. A Vercel project deleted while twenty call sites still
// built its URL. A deploy verifier following a redirect and grading the login page. None of those
// show up in a diff, a typecheck, or an importer search, because nothing imports a string.
//
// This reports REFERENCES, not breakage. It gives you leads. You decide what actually breaks.
//
//   node blast-surfaces.mjs              against the working tree diff vs HEAD
//   node blast-surfaces.mjs --staged     against what is staged
//   node blast-surfaces.mjs --files a b  against named files
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const argv = process.argv.slice(2);
const sh = (cmd, args, ms = 20000) => {
  try { return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: ms }); }
  catch { return ""; }
};
const root = sh("git", ["rev-parse", "--show-toplevel"]).trim() || process.cwd();

let changed;
const fi = argv.indexOf("--files");
if (fi >= 0) changed = argv.slice(fi + 1).filter((a) => !a.startsWith("--"));
else changed = sh("git", ["-C", root, ...(argv.includes("--staged") ? ["diff", "--cached", "--name-only"] : ["diff", "--name-only", "HEAD"])])
  .split("\n").map((s) => s.trim()).filter(Boolean);

if (!changed.length) { console.log("\n  nothing changed, so nothing to trace\n"); process.exit(0); }

// ripgrep when present (it is on this machine), grep as the fallback so the script is portable.
const RG = sh("which", ["rg"]).trim();
function search(needle, { globs = [] } = {}) {
  const out = RG
    ? sh("rg", ["--no-heading", "--line-number", "--fixed-strings", "--max-count", "3",
        ...globs.flatMap((g) => ["-g", g]), "-g", "!node_modules", "-g", "!.next", "-g", "!dist",
        "-g", "!*.lock", "-g", "!package-lock.json", needle, root])
    : sh("grep", ["-rn", "--exclude-dir=node_modules", "--exclude-dir=.next", "--exclude-dir=dist", "-F", needle, root]);
  return String(out).split("\n").map((l) => l.trim()).filter(Boolean)
    .map((l) => l.replace(root + "/", ""))
    .filter((l) => !changed.some((c) => l.startsWith(c + ":")))   // a file referencing itself is noise
    .slice(0, 8);
}

// The outbound lane. Anything here can reach a real stranger, so it is called out on its own
// rather than buried in a list of references.
const OUTBOUND = /(outreach|approval|send-queue|publish|post-queue|buffer|gmail|email|whatsapp|telegram|draft)/i;

const findings = [];
for (const f of changed) {
  const abs = path.join(root, f);
  const basename = path.basename(f);
  const noExt = basename.replace(/\.[^.]+$/, "");
  const hits = {};

  // 1. A config file read by name. The rename that breaks a routine at 08:00 and nowhere else.
  if (/\.json$/.test(f) && /(^|\/)(config|data)\//.test(f)) {
    const r = search(basename);
    if (r.length) hits["read by name"] = r;
    // Top-level keys are the other half: a renamed key is a silent undefined at the reader.
    try {
      const j = JSON.parse(fs.readFileSync(abs, "utf8"));
      const keys = Object.keys(j).filter((k) => !k.startsWith("_")).slice(0, 6);
      const keyHits = keys.flatMap((k) => search(`"${k}"`, { globs: ["*.ts", "*.tsx", "*.mjs", "*.js"] }).map((h) => `${h}   (key: ${k})`));
      if (keyHits.length) hits["keys referenced in code"] = keyHits.slice(0, 6);
    } catch { /* not an object, or not valid JSON right now, which is itself worth noticing */ }
  }

  // 2. An API route, reached by string path and therefore invisible to tsc.
  const route = f.match(/src\/app\/(api\/.+)\/route\.(ts|tsx|js|mjs)$/);
  if (route) {
    const p = "/" + route[1];
    const r = search(p);
    if (r.length) hits[`fetched as ${p}`] = r;
    else hits[`fetched as ${p}`] = ["nothing found. Either it is dead, or a caller builds the path dynamically. Check before you assume dead."];
  }

  // 3. A script or routine named in a plist, a schedule, or a package script. These fail at run
  //    time on a timer, so a broken one is discovered hours later by nobody watching.
  // Framework filenames are shared by hundreds of files, so searching the bare stem returns the
  // whole repo and teaches you to skim past this section. Search the full path for those instead.
  const GENERIC = /^(route|page|layout|index|config|types|utils|lib|helpers|constants|middleware|main)$/;
  if (/\.(mjs|js|ts|sh)$/.test(f)) {
    const r = GENERIC.test(noExt)
      ? search(f)
      : [...search(basename), ...search(noExt, { globs: ["*.plist", "*.json", "*.md"] })];
    const uniq = [...new Set(r)];
    if (uniq.length) hits["named by path or slug"] = uniq.slice(0, 8);
  }

  // 4. launchd. A plist referencing a moved path fails at login with no build error anywhere.
  const plists = search(noExt, { globs: ["*.plist"] });
  if (plists.length) hits["launchd plist"] = plists;

  // 5. The outbound lane.
  if (OUTBOUND.test(f)) {
    hits["OUTBOUND LANE"] = ["this file sits on a path that can reach a real person. Nothing here ships without the approval gate, and a test that mails a stranger is not a test."];
  }

  if (Object.keys(hits).length) findings.push([f, hits]);
}

console.log(`\n  blast surfaces  ${path.basename(root)}  (${changed.length} changed file(s))\n`);
if (!findings.length) {
  console.log("  No string-level consumers found for anything in this diff.");
  console.log("  That is a lead, not a verdict: it means nothing NAMES these files. Imports and");
  console.log("  types are still yours to check, and so is anything built from a path at runtime.\n");
  process.exit(0);
}
for (const [f, hits] of findings) {
  console.log(`  ${f}`);
  for (const [label, rows] of Object.entries(hits)) {
    console.log(`    ${label}`);
    for (const r of rows) console.log(`      ${r}`);
  }
  console.log();
}
console.log("  These are references, not breakage. Open each one and decide.");
console.log("  Then find the ONE fact the change is safe because of, and prove it by running code.\n");
