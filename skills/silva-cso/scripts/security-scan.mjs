#!/usr/bin/env node
// silva-cso: run whatever security scanners this machine actually has, honestly. Zero deps.
//
//   node security-scan.mjs                 # scan the working tree
//   node security-scan.mjs --diff main     # only what this branch changed
//   node security-scan.mjs --json
//   node security-scan.mjs --install       # print install commands for missing scanners
//
// Design rule: NEVER report a clean bill of health for a scanner that did not run. A skipped
// scanner that could have run is reported as SKIPPED with the reason and the install command, and
// it degrades the verdict to INCOMPLETE. "No findings" from a tool that is not installed is the
// single most dangerous output a security script can produce. A scanner that does not apply to the
// repo at all (npm audit with no package.json) is not a coverage gap and does not degrade it.

import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const argv = process.argv.slice(2);
const flagVal = (n) => {
  const i = argv.indexOf(n);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : undefined;
};
const JSON_OUT = argv.includes("--json");
const DIFF_BASE = flagVal("--diff");
const SHOW_INSTALL = argv.includes("--install");

const have = (bin) => {
  try {
    execFileSync("command", ["-v", bin], { stdio: "ignore", shell: "/bin/sh" });
    return true;
  } catch {
    return false;
  }
};

function run(cmd, args, { allowFail = true } = {}) {
  try {
    const stdout = execFileSync(cmd, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 32 * 1024 * 1024,
    });
    return { code: 0, stdout };
  } catch (err) {
    if (!allowFail) throw err;
    return {
      code: err.status ?? 1,
      stdout: String(err.stdout ?? ""),
      stderr: String(err.stderr ?? ""),
    };
  }
}

const results = [];
const add = (r) => results.push(r);

// -------------------------------------------------------------- 1. secrets (gitleaks)

if (have("gitleaks")) {
  // Scan history, not just the tree. A secret committed and then deleted is still leaked, and
  // that is precisely the case a working-tree scan misses.
  const args = DIFF_BASE
    ? ["detect", "--no-banner", "--report-format", "json", "--report-path", "/dev/stdout", "--log-opts", `${DIFF_BASE}..HEAD`]
    : ["detect", "--no-banner", "--report-format", "json", "--report-path", "/dev/stdout"];
  const r = run("gitleaks", args);
  let findings = [];
  try {
    findings = JSON.parse(r.stdout.trim() || "[]");
  } catch {
    findings = [];
  }
  add({
    tool: "gitleaks",
    what: "secrets in git history",
    status: "ran",
    findings: findings.map((f) => ({
      severity: "high",
      rule: f.RuleID ?? f.Description,
      file: f.File,
      line: f.StartLine,
      detail: f.Description,
    })),
  });
} else {
  add({
    tool: "gitleaks",
    what: "secrets in git history",
    status: "SKIPPED",
    why: "not installed",
    install: "brew install gitleaks",
  });
}

// -------------------------------------------------------------- 2. SAST (semgrep)

const semgrepRunner = have("semgrep") ? ["semgrep"] : have("uvx") ? ["uvx", "semgrep"] : null;
if (semgrepRunner) {
  const [bin, ...pre] = semgrepRunner;
  const args = [...pre, "--config", "auto", "--json", "--quiet", "--error"];
  if (DIFF_BASE) args.push("--baseline-commit", DIFF_BASE);
  const r = run(bin, args);
  let parsed = { results: [] };
  try {
    parsed = JSON.parse(r.stdout || "{}");
  } catch {
    /* semgrep prints progress to stderr, a parse failure here means it never produced JSON */
  }
  if (!r.stdout) {
    add({
      tool: "semgrep",
      what: "static analysis (injection, authz, crypto, taint)",
      status: "SKIPPED",
      why: `produced no JSON (${(r.stderr || "").split("\n")[0] || "unknown error"})`,
      install: "uv tool install semgrep",
    });
  } else {
    add({
      tool: "semgrep",
      what: "static analysis (injection, authz, crypto, taint)",
      status: "ran",
      findings: (parsed.results ?? []).map((f) => ({
        severity: (f.extra?.severity ?? "warning").toLowerCase(),
        rule: f.check_id,
        file: f.path,
        line: f.start?.line,
        detail: f.extra?.message?.split("\n")[0],
      })),
    });
  }
} else {
  add({
    tool: "semgrep",
    what: "static analysis (injection, authz, crypto, taint)",
    status: "SKIPPED",
    why: "not installed and no uvx to run it with",
    install: "uv tool install semgrep   # or: brew install semgrep",
  });
}

// -------------------------------------------------------------- 3. dependencies

if (existsSync("package.json") && have("npm")) {
  const r = run("npm", ["audit", "--json", "--audit-level=high"]);
  let parsed = {};
  try {
    parsed = JSON.parse(r.stdout || "{}");
  } catch {
    /* ignore */
  }
  const vulns = parsed.vulnerabilities ?? {};
  const findings = Object.values(vulns)
    .filter((v) => ["high", "critical"].includes(v.severity))
    .map((v) => ({
      severity: v.severity,
      rule: `vulnerable dependency: ${v.name}`,
      file: "package.json",
      detail: `${v.name} ${v.range ?? ""}, via ${(v.effects ?? []).join(", ") || "direct"}`,
    }));
  add({ tool: "npm audit", what: "known-vulnerable dependencies", status: "ran", findings });
} else {
  add({
    tool: "npm audit",
    what: "known-vulnerable dependencies",
    status: "SKIPPED",
    why: existsSync("package.json") ? "npm not found" : "no package.json",
  });
}

// -------------------------------------------------------------- 4. committed env files

// Cheap, zero-dep, and catches the mistake that actually happens most often on client sites.
if (have("git")) {
  const tracked = run("git", ["ls-files"]).stdout.split("\n").filter(Boolean);
  const risky = tracked.filter((f) =>
    /(^|\/)\.env(\.|$)|(^|\/)(id_rsa|id_ed25519)$|\.pem$|\.p12$|(^|\/)serviceAccount.*\.json$/i.test(f)
  );
  const ignored = existsSync(".gitignore") ? readFileSync(".gitignore", "utf8") : "";
  add({
    tool: "tracked-secrets",
    what: "credential files committed to the repo",
    status: "ran",
    findings: risky
      .filter((f) => !/\.env\.example$|\.env\.sample$|\.env\.template$/i.test(f))
      .map((f) => ({
        severity: "critical",
        rule: "credential file is tracked by git",
        file: f,
        detail: "Remove from the index, rotate the credential, then add to .gitignore. Deleting the file is not enough, it stays in history.",
      })),
    note: ignored.includes(".env") ? undefined : ".gitignore does not mention .env",
  });
}

// -------------------------------------------------------------- report

if (SHOW_INSTALL) {
  const missing = results.filter((r) => r.status === "SKIPPED" && r.install);
  const na = results.filter((r) => r.status === "SKIPPED" && !r.install);
  if (missing.length) {
    console.log("\n  install the missing scanners:\n");
    for (const m of missing) console.log(`    ${m.install.padEnd(44)} # ${m.tool}`);
  } else {
    console.log("\n  every installable scanner is present.");
  }
  // Report the not-applicable skips too. Without this, --install said "every scanner is
  // available" while the verdict counted a skip, which reads as a bug in the tool and trains
  // you to ignore INCOMPLETE.
  if (na.length) {
    console.log(`\n  not applicable to this repo (nothing to install):\n`);
    for (const s of na) console.log(`    ${s.tool.padEnd(18)} ${s.why}`);
  }
  console.log();
  process.exit(0);
}

const ran = results.filter((r) => r.status === "ran");
const skipped = results.filter((r) => r.status === "SKIPPED");
const all = ran.flatMap((r) => (r.findings ?? []).map((f) => ({ ...f, tool: r.tool })));
const RANK = { critical: 0, error: 1, high: 2, warning: 3, medium: 4, low: 5, info: 6 };
all.sort((a, b) => (RANK[a.severity] ?? 9) - (RANK[b.severity] ?? 9));
const blocking = all.filter((f) => ["critical", "high", "error"].includes(f.severity));

// Only a scanner that COULD have run but is not installed leaves a real gap. "no package.json"
// is not a coverage hole, so it must not degrade the verdict, or INCOMPLETE becomes noise and
// gets ignored, which defeats the point of having the state at all.
const gaps = skipped.filter((r) => r.install);
const verdict = blocking.length ? "FAIL" : gaps.length ? "INCOMPLETE" : "PASS";

if (JSON_OUT) {
  console.log(JSON.stringify({ verdict, blocking: blocking.length, findings: all, skipped, gaps: gaps.map((g) => g.tool) }, null, 2));
  process.exit(verdict === "FAIL" ? 1 : 0);
}

console.log(`\n  SECURITY SCAN${DIFF_BASE ? ` (diff vs ${DIFF_BASE})` : " (full tree)"}\n`);
for (const r of results) {
  if (r.status === "ran") {
    const n = (r.findings ?? []).length;
    console.log(`  ${n ? "x" : "o"} ${r.tool.padEnd(18)} ${n} finding(s)   ${r.what}`);
    if (r.note) console.log(`      note: ${r.note}`);
  } else {
    console.log(`  - ${r.tool.padEnd(18)} SKIPPED       ${r.why}`);
    if (r.install) console.log(`      install: ${r.install}`);
  }
}

if (all.length) {
  console.log(`\n  findings, worst first:\n`);
  for (const f of all.slice(0, 40)) {
    console.log(`  [${f.severity}] ${f.rule}`);
    console.log(`      ${f.file}${f.line ? `:${f.line}` : ""}  (${f.tool})`);
    if (f.detail) console.log(`      ${f.detail.slice(0, 160)}`);
  }
  if (all.length > 40) console.log(`\n  ... and ${all.length - 40} more. Use --json for the full set.`);
}

console.log(`\n  ${"-".repeat(64)}`);
const nonBlocking = all.length - blocking.length;
// State the non-blocking count on the verdict line. A bare "PASS" printed under 31 visible
// findings reads as a broken tool and teaches you to distrust the verdict.
console.log(`  verdict: ${verdict}${nonBlocking ? `  (${nonBlocking} non-blocking finding(s) to review)` : ""}`);
if (verdict === "FAIL") {
  console.log(`  ${blocking.length} blocking finding(s). Do not ship.`);
} else if (verdict === "INCOMPLETE") {
  console.log(`  No blocking findings, but ${gaps.length} scanner(s) did not run (${gaps.map((g) => g.tool).join(", ")}), so this is`);
  console.log(`  NOT a clean bill of health. Install them: node security-scan.mjs --install`);
}
console.log();

process.exit(verdict === "FAIL" ? 1 : 0);
