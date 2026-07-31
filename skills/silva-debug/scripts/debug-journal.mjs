#!/usr/bin/env node
// silva-debug: a journal that forces falsifiable hypotheses and blocks unexplained fixes.
// Zero deps.
//
//   node debug-journal.mjs start "<symptom>"
//   node debug-journal.mjs repro "<exact command or steps>"
//   node debug-journal.mjs hypothesis "<theory>" --predicts "<what you will observe>"
//   node debug-journal.mjs result --confirmed|--refuted "<what you actually saw>"
//   node debug-journal.mjs explain "<one-sentence mechanism>"
//   node debug-journal.mjs status
//   node debug-journal.mjs close --test <path>
//
// Why a journal instead of just thinking: in hour three of a hard bug you WILL re-test a
// hypothesis you already refuted. This refuses it and shows you when you ruled it out. And the
// --predicts field is the actual discipline: writing what you expect BEFORE you run the
// experiment is what makes a theory falsifiable instead of a story you can retrofit.

import { readFileSync, writeFileSync, existsSync } from "node:fs";

const JOURNAL = ".debug-journal.json";
const argv = process.argv.slice(2);
const cmd = argv[0];

const flag = (n) => {
  const i = argv.indexOf(n);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : undefined;
};
// First positional after the subcommand that is not a flag or a flag's value.
const positional = () => {
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) continue;
    if (i > 1 && argv[i - 1].startsWith("--") && !["--confirmed", "--refuted"].includes(argv[i - 1])) continue;
    return a;
  }
  return undefined;
};

const load = () => (existsSync(JOURNAL) ? JSON.parse(readFileSync(JOURNAL, "utf8")) : null);
const save = (j) => writeFileSync(JOURNAL, JSON.stringify(j, null, 2) + "\n");

function fail(msg) {
  console.error(`\n  x ${msg}\n`);
  process.exit(1);
}

// Hedge words that mean you have a CATEGORY of bug, not a mechanism. A category cannot predict
// anything checkable, so it cannot be verified, so it is not an explanation.
const HEDGES = [
  "somehow",
  "some reason",
  "probably",
  "might be",
  "maybe",
  "i think",
  "seems to",
  "not sure",
  "weird",
  "flaky",
];
// These are fine INSIDE a mechanism but not as the whole thing.
const CATEGORIES = ["race condition", "timing issue", "timing problem", "async issue", "caching issue"];

function needJournal() {
  const j = load();
  if (!j) fail('no debug session. Start one: node debug-journal.mjs start "<symptom>"');
  return j;
}

// ------------------------------------------------------------------ start

if (cmd === "start") {
  const symptom = positional();
  if (!symptom) fail('start needs the symptom: node debug-journal.mjs start "<what you observe>"');
  const existing = load();
  if (existing && !existing.closedAt) {
    fail(
      `a session is already open: "${existing.symptom}"\n\n` +
        `    Two bugs at once look like one incomprehensible bug. Close this one first\n` +
        `    (node debug-journal.mjs close --test <path>) or delete ${JOURNAL} to abandon it.`
    );
  }
  save({
    symptom,
    startedAt: new Date().toISOString(),
    repro: null,
    hypotheses: [],
    mechanism: null,
    closedAt: null,
  });
  console.log(`\n  o session started: ${symptom}\n`);
  console.log(`  Phase 1 is reproduce on demand. Until the failure happens when you ASK it to,`);
  console.log(`  you cannot tell a fix from a coincidence.\n`);
  console.log(`    node debug-journal.mjs repro "<exact command or steps>"\n`);
  process.exit(0);
}

// ------------------------------------------------------------------ repro

if (cmd === "repro") {
  const j = needJournal();
  const steps = positional();
  if (!steps) fail('repro needs the exact trigger: node debug-journal.mjs repro "<command>"');
  j.repro = { steps, at: new Date().toISOString() };
  save(j);
  console.log(`\n  o reproduction recorded:\n      ${steps}\n`);
  console.log(`  Now phase 2, locate. Bisect, do not browse.`);
  console.log(`  If it used to work, 'git bisect' gives you the exact commit in log2(n) runs.\n`);
  console.log(`    node debug-journal.mjs hypothesis "<theory>" --predicts "<what you will see>"\n`);
  process.exit(0);
}

// ------------------------------------------------------------------ hypothesis

if (cmd === "hypothesis") {
  const j = needJournal();
  const theory = positional();
  const predicts = flag("--predicts");
  if (!theory) fail('hypothesis needs a theory');
  if (!predicts) {
    fail(
      'hypothesis needs --predicts "<what you will observe if this is true>".\n\n' +
        "    A theory that predicts nothing checkable is a story. Writing the prediction\n" +
        "    BEFORE the experiment is the whole discipline: it stops you retrofitting the\n" +
        "    theory to whatever you happen to see."
    );
  }
  if (!j.repro) {
    console.log(`\n  ! no reproduction recorded yet.`);
    console.log(`    Hypothesising before you can reproduce on demand means you will not be able`);
    console.log(`    to tell a fix from a coincidence. Consider 'repro' first.\n`);
  }

  // Refuse a theory already ruled out. This is the thing memory reliably fails at.
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
  const prior = j.hypotheses.find((h) => norm(h.theory) === norm(theory));
  if (prior && prior.outcome === "refuted") {
    fail(
      `you already refuted this theory at ${prior.resolvedAt}:\n\n` +
        `      theory:   ${prior.theory}\n` +
        `      observed: ${prior.observed}\n\n` +
        `    Re-testing a refuted hypothesis is the classic hour-three mistake. If you now\n` +
        `    believe the refutation was wrong, say why and phrase the new theory differently.`
    );
  }

  const open = j.hypotheses.find((h) => !h.outcome);
  if (open) {
    fail(
      `hypothesis "${open.theory}" is still open.\n\n` +
        `    Resolve it before starting another, or you will not know which experiment\n` +
        `    produced which result:\n\n` +
        `      node debug-journal.mjs result --confirmed "<what you saw>"\n` +
        `      node debug-journal.mjs result --refuted   "<what you saw>"`
    );
  }

  j.hypotheses.push({ theory, predicts, at: new Date().toISOString(), outcome: null, observed: null });
  save(j);
  console.log(`\n  o hypothesis #${j.hypotheses.length}: ${theory}`);
  console.log(`    predicts: ${predicts}\n`);
  console.log(`  Run the experiment, then record what you ACTUALLY saw:\n`);
  console.log(`    node debug-journal.mjs result --confirmed "<observation>"`);
  console.log(`    node debug-journal.mjs result --refuted   "<observation>"\n`);
  process.exit(0);
}

// ------------------------------------------------------------------ result

if (cmd === "result") {
  const j = needJournal();
  const confirmed = argv.includes("--confirmed");
  const refuted = argv.includes("--refuted");
  if (confirmed === refuted) fail("pass exactly one of --confirmed or --refuted");
  const observed = flag("--confirmed") ?? flag("--refuted");
  if (!observed) fail('record what you actually saw: result --confirmed "<observation>"');

  const open = j.hypotheses.find((h) => !h.outcome);
  if (!open) fail('no open hypothesis. Add one: hypothesis "<theory>" --predicts "<...>"');

  open.outcome = confirmed ? "confirmed" : "refuted";
  open.observed = observed;
  open.resolvedAt = new Date().toISOString();
  save(j);

  console.log(`\n  o hypothesis ${open.outcome}: ${open.theory}`);
  console.log(`    predicted: ${open.predicts}`);
  console.log(`    observed:  ${observed}\n`);
  if (confirmed) {
    console.log(`  Now state the MECHANISM, cause to effect, in one sentence:\n`);
    console.log(`    node debug-journal.mjs explain "<mechanism>"\n`);
  } else {
    console.log(`  Ruled out, and recorded so you cannot re-test it. Next theory.\n`);
  }
  process.exit(0);
}

// ------------------------------------------------------------------ explain

if (cmd === "explain") {
  const j = needJournal();
  const mechanism = positional();
  if (!mechanism) fail('explain needs the mechanism in one sentence');

  const lower = mechanism.toLowerCase();
  const hedge = HEDGES.find((h) => lower.includes(h));
  if (hedge) {
    fail(
      `"${hedge}" means you do not have a mechanism yet.\n\n` +
        `    A mechanism is cause to effect with no gap. Compare:\n\n` +
        `      not enough: "the webhook somehow fails signature validation"\n` +
        `      mechanism:  "express.json() consumed the request stream, so the HMAC hashed\n` +
        `                   an empty buffer and never matched"\n\n` +
        `    If you cannot say it without hedging, go back to phase 2 and bisect further.`
    );
  }
  // A bare category with nothing else is not a mechanism either.
  const bareCategory = CATEGORIES.find((c) => lower.includes(c)) && mechanism.split(/\s+/).length < 12;
  if (bareCategory) {
    fail(
      `that is a CATEGORY of bug, not a mechanism.\n\n` +
        `    "race condition" does not say which two things race, on what state, or which\n` +
        `    order breaks. A category cannot predict anything checkable, so it cannot be\n` +
        `    verified. Name the two operations and the shared state.`
    );
  }
  if (!j.hypotheses.some((h) => h.outcome === "confirmed")) {
    fail(
      `no hypothesis has been confirmed yet.\n\n` +
        `    An explanation with no confirmed experiment behind it is a guess with better\n` +
        `    grammar. Test the theory first, then explain.`
    );
  }

  j.mechanism = { text: mechanism, at: new Date().toISOString() };
  save(j);
  console.log(`\n  o mechanism recorded:\n      ${mechanism}\n`);
  console.log(`  Phase 4. Fix the CAUSE, not the symptom, then ask the question everyone skips:`);
  console.log(`  how many other places have this same bug? A root cause usually has siblings.\n`);
  console.log(`  Then lock it with silva-tdd (test reproduces the bug BEFORE the fix), and:\n`);
  console.log(`    node debug-journal.mjs close --test <path to the regression test>\n`);
  process.exit(0);
}

// ------------------------------------------------------------------ status

if (cmd === "status") {
  const j = load();
  if (!j) {
    console.log(`\n  no debug session.\n`);
    process.exit(0);
  }
  console.log(`\n  DEBUG SESSION${j.closedAt ? " (closed)" : ""}\n`);
  console.log(`  symptom : ${j.symptom}`);
  console.log(`  started : ${j.startedAt}`);
  console.log(`  repro   : ${j.repro ? j.repro.steps : "x NOT REPRODUCED ON DEMAND YET"}`);
  console.log(`\n  hypotheses (${j.hypotheses.length}):`);
  if (!j.hypotheses.length) console.log(`      (none yet)`);
  for (const [i, h] of j.hypotheses.entries()) {
    const mark = h.outcome === "confirmed" ? "o" : h.outcome === "refuted" ? "-" : "?";
    console.log(`    ${mark} #${i + 1} [${(h.outcome ?? "open").padEnd(9)}] ${h.theory}`);
    console.log(`         predicted: ${h.predicts}`);
    if (h.observed) console.log(`         observed:  ${h.observed}`);
  }
  console.log(`\n  mechanism: ${j.mechanism ? j.mechanism.text : "x NOT EXPLAINED YET"}`);
  if (j.regressionTest) console.log(`  locked by: ${j.regressionTest}`);
  const ready = j.mechanism && j.repro;
  console.log(`\n  ${ready ? "o ready to fix" : "x not ready to change code for a FIX (experiments are fine)"}\n`);
  process.exit(ready ? 0 : 1);
}

// ------------------------------------------------------------------ close

if (cmd === "close") {
  const j = needJournal();
  const test = flag("--test");
  if (!j.mechanism) {
    fail(
      `cannot close without a mechanism.\n\n` +
        `    "I think it's fixed now" is not a conclusion. If you cannot explain why the fix\n` +
        `    works, the bug is still there and you have added a change nobody understands.`
    );
  }
  if (!test) {
    fail(
      `close needs --test <path>.\n\n` +
        `    A bug fixed without a regression test comes back. Write the test, watch it FAIL\n` +
        `    against the unfixed code (silva-tdd red), then apply the fix.`
    );
  }
  j.closedAt = new Date().toISOString();
  j.regressionTest = test;
  save(j);
  const refuted = j.hypotheses.filter((h) => h.outcome === "refuted").length;
  console.log(`\n  o closed: ${j.symptom}`);
  console.log(`    mechanism: ${j.mechanism.text}`);
  console.log(`    locked by: ${test}`);
  console.log(`    ${refuted} dead end(s) ruled out along the way\n`);
  console.log(`  If any of this was non-obvious, it belongs in docs/LEARNINGS.md so it is not`);
  console.log(`  relearned. A bug that cost you hours is worth one line.\n`);
  process.exit(0);
}

console.log(`
  silva-debug journal

    start "<symptom>"                              begin a session
    repro "<exact command>"                        phase 1, reproduce on demand
    hypothesis "<theory>" --predicts "<observation>"   phase 2, falsifiable theory
    result --confirmed|--refuted "<what you saw>"  record the experiment
    explain "<mechanism>"                          phase 3, cause to effect
    close --test <path>                            phase 4, locked by a test
    status                                         where you are

  You may not change code to FIX until 'status' says ready. Experiments are always fine.
`);
process.exit(cmd ? 1 : 0);
