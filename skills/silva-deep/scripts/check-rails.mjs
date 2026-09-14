#!/usr/bin/env node
// Checks the house rails against THIS repo before a deep run starts, so you find out now instead
// of at commit time. Zero dependencies. Reports, never edits.
//
//   node scripts/check-rails.mjs            check the working tree
//   node scripts/check-rails.mjs --staged   check only what is staged
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const staged = process.argv.includes("--staged");
const sh = (cmd, args, ms = 15000) => {
  try { return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: ms }); }
  catch { return ""; }
};
const root = sh("git", ["rev-parse", "--show-toplevel"]).trim() || process.cwd();
const at = (p) => path.join(root, p);
const has = (p) => fs.existsSync(at(p));
const pkg = (() => { try { return JSON.parse(fs.readFileSync(at("package.json"), "utf8")); } catch { return null; } })();

const pass = [], warn = [], fail = [];

// 1. Em dashes. The hard rule, and the one that is invisible until someone reads the output.
// Only files this change touches: policing the whole repo's history is not this script's job.
const changed = sh("git", staged ? ["diff", "--cached", "--name-only"] : ["diff", "--name-only", "HEAD"])
  .split("\n").map((s) => s.trim()).filter(Boolean)
  .filter((f) => /\.(ts|tsx|js|jsx|mjs|cjs|md|json|txt|html|css)$/.test(f));
// The rule is about what Ian writes, not what he collects. Scraped hooks, harvested leads and
// vendor fixtures carry other people's punctuation, and flagging those trains you to ignore the
// check, which is worse than not having one. They are reported separately, never as a break.
const CAPTURED = /(^|\/)(data|fixtures|__fixtures__|snapshots|__snapshots__|vendor|third[-_]party)\//;
const EM = String.fromCharCode(0x2014);
const dashed = [], captured = [];
for (const f of changed) {
  let t; try { t = fs.readFileSync(at(f), "utf8"); } catch { continue; }
  const bucket = CAPTURED.test(f) ? captured : dashed;
  t.split("\n").forEach((l, i) => { if (l.includes(EM)) bucket.push(`${f}:${i + 1}`); });
}
if (!changed.length) pass.push("no changed text files to check for em dashes");
else if (dashed.length) fail.push(`em dash in ${dashed.length} authored place(s): ${dashed.slice(0, 5).join(", ")}${dashed.length > 5 ? " ..." : ""}`);
else pass.push(`no em dashes across ${changed.length - captured.length} authored file(s)`);
if (captured.length) warn.push(`${captured.length} em dash(es) sit in captured data (${captured[0].split(":")[0]}), which is collected not authored, so not a break`);

// 2. The ratchet. A repo with no LEARNINGS file has nowhere to put the lesson, so the loop is open.
if (has("docs/LEARNINGS.md")) {
  const size = fs.statSync(at("docs/LEARNINGS.md")).size;
  pass.push(`docs/LEARNINGS.md present (${(size / 1024).toFixed(0)}kb)`);
} else warn.push("no docs/LEARNINGS.md, so there is nowhere to write the lesson. Create it before you close the loop.");

// 3. The lock. Tests are what stop a fix coming back.
const scripts = pkg?.scripts || {};
if (scripts.test) pass.push(`test command: npm test  (${scripts.test})`);
else warn.push("no npm test script, so nothing locks a fix shut");

// 4. The Next.js rebuild trap. A repo that runs `next start` must have a paired rebuild+restart,
// because a bare build against a running start serves stale chunks and blanks the page.
const usesNextStart = /next start/.test(scripts.start || "") || /next start/.test(JSON.stringify(scripts));
if (usesNextStart) {
  if (scripts["deploy:local"]) pass.push("deploy:local present, so rebuild and restart stay paired");
  else fail.push("this repo runs `next start` but has no deploy:local. A bare build against live blanks the page.");
}

// 5. Is something already serving? Running a build under a live server is the exact failure above.
const ports = [...new Set((JSON.stringify(scripts).match(/-p\s*(\d{4})/g) || []).map((m) => m.replace(/\D/g, "")))];
for (const p of ports.length ? ports : ["3000", "4321"]) {
  const busy = sh("lsof", ["-ti", `tcp:${p}`]).trim();
  if (busy) warn.push(`port ${p} is already serving (pid ${busy.split("\n")[0]}). Use deploy:local, do not build underneath it.`);
}

// 6. Secrets, because an outbound gate is worth nothing if the key is already in the diff.
// Scoped to the diff on purpose. `gitleaks detect --no-git` walks the whole tree including
// node_modules and any scraped CSV sitting in the repo, which on a real project takes minutes and
// is not what this check is for.
if (sh("which", ["gitleaks"]).trim()) {
  const out = sh("gitleaks", ["protect", "--staged", "--no-banner", "-v"], 30000);
  if (/leaks found: [1-9]/i.test(out)) fail.push("gitleaks found something staged. Do not commit until it is out.");
  else if (out.trim()) pass.push("gitleaks clean on staged changes");
  else warn.push("gitleaks ran but said nothing, so treat it as unchecked");
} else warn.push("gitleaks not installed, so nothing is screening for committed secrets");

const icon = { pass: "ok  ", warn: "warn", fail: "FAIL" };
console.log(`\n  rails check  ${path.basename(root)}\n`);
for (const [k, arr] of [["fail", fail], ["warn", warn], ["pass", pass]]) {
  for (const m of arr) console.log(`  ${icon[k]}  ${m}`);
}
console.log(fail.length ? `\n  ${fail.length} rail(s) broken. Fix before you go deep.\n` : `\n  Rails clear.${warn.length ? ` ${warn.length} thing(s) worth knowing.` : ""}\n`);
process.exit(fail.length ? 1 : 0);
