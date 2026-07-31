#!/usr/bin/env node
// silva-tdd: enforce that every test was watched FAILING before the implementation existed.
// Zero deps.
//
//   node tdd-gate.mjs red   --test <pattern> --why "<behaviour in one line>"
//   node tdd-gate.mjs green --test <pattern>
//   node tdd-gate.mjs status
//   node tdd-gate.mjs reset --test <pattern>
//   node tdd-gate.mjs --cmd "npx vitest run" red --test src/x.test.ts
//
// `red` runs the suite and REQUIRES a failure. A passing test at the red step is a broken test,
// not good news, so it exits 1 and says why. `green` runs it again, requires a pass, and refuses
// if no red was ever recorded for that pattern. State in .tdd-state.json.
//
// The failure OUTPUT is stored, not just the exit code, because "it failed" is not enough: a
// test that fails to compile, has a bad import, or is missing a fixture is a BROKEN test, not a
// failing one. Red means the assertion ran and disagreed. Storing the text is what lets the green
// step tell you whether you fixed the failure you set out to fix or a different one.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const argv = process.argv.slice(2);
const cmdName = argv.find((a) => !a.startsWith("--") && !isValueOf(a));
function isValueOf(arg) {
  const i = argv.indexOf(arg);
  return i > 0 && ["--test", "--why", "--cmd"].includes(argv[i - 1]);
}
const flag = (n) => {
  const i = argv.indexOf(n);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : undefined;
};

const STATE = ".tdd-state.json";
const TEST = flag("--test");
const WHY = flag("--why");
const CMD_OVERRIDE = flag("--cmd");

const loadState = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {});
const saveState = (s) => writeFileSync(STATE, JSON.stringify(s, null, 2) + "\n");

function fail(msg) {
  console.error(`\n  x ${msg}\n`);
  process.exit(1);
}

// Detect the project's runner instead of assuming npm test.
function detectCmd() {
  if (CMD_OVERRIDE) return CMD_OVERRIDE;
  if (!existsSync("package.json")) fail("no package.json. Pass --cmd \"<your test command>\".");
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  if (deps.vitest) return "npx vitest run";
  if (deps.jest) return "npx jest";
  if (pkg.scripts?.test) return "npm test --";
  fail("could not detect a test runner. Pass --cmd \"<your test command>\".");
}

// Signals that the run never got as far as evaluating an assertion. These mean the test is
// BROKEN, which does not count as red. Distinguishing this is the whole value of the gate.
const BROKEN_SIGNALS = [
  ["Cannot find module", "a bad import path"],
  ["Cannot find name", "a TypeScript name error"],
  ["error TS", "a TypeScript compile error"],
  ["SyntaxError", "a syntax error"],
  ["No test files found", "the pattern matched no test files"],
  ["is not a function", "a wiring problem, not a behaviour disagreement"],
  ["ReferenceError", "an undefined reference"],
];

function runTests(pattern) {
  const base = detectCmd();
  const cmd = pattern ? `${base} ${pattern}` : base;
  try {
    const stdout = execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 16 * 1024 * 1024 });
    return { passed: true, output: stdout, cmd };
  } catch (err) {
    return {
      passed: false,
      output: `${String(err.stdout ?? "")}\n${String(err.stderr ?? "")}`.trim(),
      cmd,
    };
  }
}

function diagnose(output) {
  for (const [needle, meaning] of BROKEN_SIGNALS) {
    if (output.includes(needle)) return meaning;
  }
  return null;
}

// Keep the assertion-level lines, which are what you actually need to read at the red step.
function excerpt(output, lines = 24) {
  const interesting = output
    .split("\n")
    .filter((l) => /(expected|received|AssertionError|FAIL|✕|×|✗|Error:|at )/i.test(l));
  return (interesting.length ? interesting : output.split("\n")).slice(0, lines).join("\n");
}

const state = loadState();

// ------------------------------------------------------------------ status

if (cmdName === "status") {
  const entries = Object.entries(state);
  if (!entries.length) {
    console.log(`\n  no TDD cycles recorded.\n`);
    process.exit(0);
  }
  console.log(`\n  TDD cycles\n`);
  let stuck = 0;
  for (const [pattern, s] of entries) {
    const mark = s.phase === "green" ? "o" : "x";
    if (s.phase === "red") stuck++;
    console.log(`  ${mark} [${s.phase.toUpperCase().padEnd(5)}] ${pattern}`);
    if (s.why) console.log(`      behaviour: ${s.why}`);
    console.log(`      red at ${s.redAt ?? "never"}${s.greenAt ? `, green at ${s.greenAt}` : ""}`);
  }
  console.log(`\n  ${entries.length} cycle(s), ${stuck} still RED (implementation not written yet)\n`);
  process.exit(stuck ? 1 : 0);
}

// ------------------------------------------------------------------ reset

if (cmdName === "reset") {
  if (!TEST) fail("reset needs --test <pattern>");
  delete state[TEST];
  saveState(state);
  console.log(`\n  o cleared the cycle for ${TEST}\n`);
  process.exit(0);
}

// ------------------------------------------------------------------ red

if (cmdName === "red") {
  if (!TEST) fail('red needs --test <pattern>');
  if (!WHY) fail('red needs --why "<the behaviour in one line>". If you cannot state it, the test is not ready.');

  const r = runTests(TEST);

  if (r.passed) {
    fail(
      `RED FAILED: the test PASSED.\n\n` +
        `    ${r.cmd}\n\n` +
        `    A test that passes before the implementation exists is not testing the\n` +
        `    implementation. Check the four usual causes:\n` +
        `      1. asserting on a mock's return value\n` +
        `      2. no assertion actually running (unawaited async is the usual cause)\n` +
        `      3. a tautology (expect(x.a).toBe(x.a))\n` +
        `      4. testing the wrong thing successfully (status code when the bug is the body)`
    );
  }

  const broken = diagnose(r.output);
  if (broken) {
    fail(
      `NOT RED, BROKEN: the run failed on ${broken}.\n\n` +
        `${excerpt(r.output, 12)}\n\n` +
        `    Red means the assertion RAN and disagreed. Fix the test so it executes,\n` +
        `    then run red again. An exit code of 1 is not the same as a failing assertion.`
    );
  }

  state[TEST] = {
    phase: "red",
    why: WHY,
    redAt: new Date().toISOString(),
    redOutput: excerpt(r.output),
    cmd: r.cmd,
  };
  saveState(state);

  console.log(`\n  o RED recorded for ${TEST}`);
  console.log(`    behaviour: ${WHY}\n`);
  console.log(`  It failed like this. Read it, and confirm this is the reason you expected:\n`);
  console.log(
    excerpt(r.output, 16)
      .split("\n")
      .map((l) => `      ${l}`)
      .join("\n")
  );
  console.log(`\n  Now write the LEAST code that passes. Then: node tdd-gate.mjs green --test ${TEST}\n`);
  process.exit(0);
}

// ------------------------------------------------------------------ green

if (cmdName === "green") {
  if (!TEST) fail("green needs --test <pattern>");
  const prior = state[TEST];
  if (!prior) {
    fail(
      `no RED was ever recorded for ${TEST}.\n\n` +
        `    You cannot go green on a test that was never watched failing. That test has\n` +
        `    never been challenged, so nothing proves it can fail. Run this first:\n\n` +
        `      node tdd-gate.mjs red --test ${TEST} --why "<behaviour>"\n\n` +
        `    If the implementation already exists, break it deliberately (or stash it) so\n` +
        `    the test can fail honestly, then restore it.`
    );
  }

  const r = runTests(TEST);
  if (!r.passed) {
    console.error(`\n  x still failing:\n`);
    console.error(
      excerpt(r.output, 20)
        .split("\n")
        .map((l) => `      ${l}`)
        .join("\n")
    );
    console.error(`\n    Recorded RED failure was:\n`);
    console.error(
      (prior.redOutput ?? "(none)")
        .split("\n")
        .slice(0, 8)
        .map((l) => `      ${l}`)
        .join("\n")
    );
    console.error(`\n    If these differ, you changed which test fails rather than fixing it.\n`);
    process.exit(1);
  }

  state[TEST] = { ...prior, phase: "green", greenAt: new Date().toISOString() };
  saveState(state);

  console.log(`\n  o GREEN for ${TEST}`);
  console.log(`    behaviour locked: ${prior.why}`);
  console.log(`    red at ${prior.redAt}, green at ${state[TEST].greenAt}\n`);
  console.log(`  Now REFACTOR. The test holds you, so shape the code properly.`);
  console.log(`  This step is where the design happens. Skipping it is how TDD gets blamed`);
  console.log(`  for ugly code.\n`);
  process.exit(0);
}

console.log(`
  silva-tdd gate

    node tdd-gate.mjs red   --test <pattern> --why "<behaviour>"
    node tdd-gate.mjs green --test <pattern>
    node tdd-gate.mjs status
    node tdd-gate.mjs reset --test <pattern>

  Optional: --cmd "npx vitest run" to override runner detection.
`);
process.exit(cmdName ? 1 : 0);
