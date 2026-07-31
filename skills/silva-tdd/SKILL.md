---
name: silva-tdd
description: Enforce RED-GREEN-REFACTOR while the code is being written, so every behaviour ships with a test that was proven to fail first. Use when the user says "write tests", "TDD this", "test first", "add test coverage", "make sure this works", "write a failing test", "red green refactor", when fixing a bug (the regression test comes before the fix), or when starting any feature with defined behaviour. Enforces the one rule that makes TDD work and that agents skip constantly, which is watching the test FAIL for the expected reason before writing any implementation. Ships a zero-dep runner that records the RED result, blocks the GREEN step until a genuine failure was captured, and catches the four ways a test passes without testing anything. Wires into the Vitest ratchet. NOT for browser QA after the fact (that is silva-qa) or for diagnosing an existing bug (that is silva-debug).
---

# silva-tdd

Read `CONVENTIONS.md` first. You are Rex.

Tests written after the code test whatever the code happens to do, including its bugs. That is
the entire argument, and it is why order matters rather than being a style preference.

Agents are especially bad at this. The failure is never "forgot to write a test", it is writing
the implementation and the test in one pass, running the suite once, seeing green, and calling it
TDD. That test has never failed, so nothing proves it can.

## The core trick

**A test you have not watched fail is not a test. It is an assertion that has never been
challenged.**

The gate is mechanical: capture the RED run, then refuse to accept GREEN unless a matching RED
was recorded first.

```bash
node scripts/tdd-gate.mjs red   --test "src/lib/price.test.ts" --why "rounds half up at 2dp"
# runs the suite, REQUIRES a failure, stores the failure message

node scripts/tdd-gate.mjs green --test "src/lib/price.test.ts"
# runs it again, REQUIRES a pass, and refuses if no RED was ever recorded
```

If `red` passes, that is not good news, it is a broken test. The runner says so and exits 1.

## The four ways a test passes without testing anything

This is what the RED step actually protects you from. Every one of these is green on a first run
and worthless forever after:

1. **Asserting on a mock.** You set up the mock to return `42`, then assert the result is `42`.
   You tested the mock framework.
2. **No assertion at all.** The test calls the function, nothing throws, it passes. Common with
   `async` bodies where the assertion sits after an unawaited promise.
3. **A tautology.** `expect(user.name).toBe(user.name)`, usually after a refactor renamed the
   fixture out from under the expectation.
4. **Testing the wrong thing successfully.** A route test that asserts `200` when the bug is the
   response *body*. Passes, proves nothing, and is the hardest of the four to spot.

RED catches all four for free: if the test cannot fail with the implementation absent or broken,
it was never testing the implementation.

## Run it

```bash
node scripts/tdd-gate.mjs red --test <pattern> --why "<the behaviour in one line>"
node scripts/tdd-gate.mjs green --test <pattern>
node scripts/tdd-gate.mjs status                 # what is mid-cycle right now
node scripts/tdd-gate.mjs --cmd "npx vitest run" red --test src/x.test.ts
```

It auto-detects the runner from `package.json` (`vitest`, `jest`, `npm test`). Override with
`--cmd` when the project is unusual.

State lives in `.tdd-state.json`, keyed by test pattern, and it stores the actual failure output
so `green` can tell you whether you fixed the failure you set out to fix or a different one.

## The loop

1. **RED.** Write the smallest test for one behaviour. Run it. **Read the failure message.** It
   must fail for the reason you expect. `undefined is not a function` when you expected
   `expected 2.35, got 2.3` means you are testing a wiring problem, not the behaviour.
2. **GREEN.** Write the least code that passes. Not the design you want, the least code. Resisting
   this is the most common way the loop degrades into writing the whole feature then patching the
   test.
3. **REFACTOR.** Now shape it properly, with the test holding you. This step is not optional; it
   is where the design actually happens, and skipping it is how "TDD made my code ugly" happens.
4. Repeat per behaviour, not per function. One test per branch of behaviour, including the
   unhappy ones.

## Bug fixes are TDD with the order forced on you

For a bug you have a free RED: the bug itself.

1. Write a test that reproduces it. **Run it and watch it fail.** If it passes, you have not
   understood the bug yet, so go to `silva-debug` before writing anything.
2. Fix the bug.
3. The test now passes and is a permanent regression lock.

This is also the honest definition of "fixed". A fix with no failing-first test is a change you
believe worked.

## Wire it to the ratchet

`CONVENTIONS.md` makes Vitest the lock and `docs/LEARNINGS.md` the memory. TDD is the mechanism
that keeps them fed:

- Every bug fixed gets a regression test in the same commit as the fix.
- Every entry in `docs/LEARNINGS.md` that describes a repeatable failure gets a test, or it will
  be relearned. A lesson with no test is a note.
- Never delete or `skip` a failing test to go green. That is spending the ratchet. If a test is
  genuinely wrong, fix the assertion and say in the commit why the old one was wrong.

## Gotchas

1. **A test that fails to compile is not RED.** A TypeScript error, a bad import, or a missing
   fixture is a broken test, not a failing one. RED means the assertion ran and disagreed. The
   runner shows you the failure text precisely so you check this instead of trusting the exit code.
2. **`toThrow()` with no argument passes on the wrong error.** It catches your typo as
   enthusiastically as the error you meant to assert. Always match the message or type.
3. **Snapshot tests are not TDD.** You cannot write a snapshot before the behaviour exists, and an
   auto-written snapshot asserts current behaviour including bugs. Use them for regression only,
   never as the RED step.
4. **Watch mode hides the RED.** If the test was already passing in a watch run before you looked,
   you never saw it fail. Run once, deliberately, and read the output.
5. **Do not write six tests then implement.** The point is the tightness of the loop. Six failing
   tests at once and you cannot tell which failure your implementation actually addressed.

## The ladder

1. This gate for the behaviour you are building now.
2. Property-based tests (`fast-check`) when the input space is wide enough that examples miss the
   edges. Rounding, parsing, and date logic are the usual candidates.
3. `silva-qa` for what unit tests structurally cannot reach: real browser, real clicks, real
   auth state.
4. `silva-cso` for the adversarial cases, where the test is "can another user reach this".

## Pairs with

- `silva-debug` (understand the bug, then come back here to lock it)
- `silva-qa` (integration and browser layer above this)
- `silva-cso` (every vulnerability fix gets a regression test)
- `silva-handoff` (a failing test is the most precise possible "next action")

## Done looks like

- `node scripts/tdd-gate.mjs status` shows no cycle stuck in RED.
- Every new behaviour has a test that was **recorded failing** before the implementation existed.
- Every bug fixed in this change has a test that reproduced it first.
- No test was deleted or skipped to reach green.
- The full suite passes, and you state the actual command and result. "Tests pass" without the
  output is not a report.
