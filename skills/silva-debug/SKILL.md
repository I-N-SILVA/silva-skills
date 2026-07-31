---
name: silva-debug
description: Find the actual root cause of a bug through four disciplined phases instead of guessing and patching. Use when the user says "this is broken", "why is this happening", "it works locally but not in prod", "fix this bug", "it's flaky", "sometimes it fails", "I don't know why", "this makes no sense", "still broken after I fixed it", or pastes a stack trace or error. Enforces the rule that separates debugging from thrashing, which is that you must be able to EXPLAIN the failure before you change any code, and you must have made it reproduce on demand first. Ships a zero-dep journal that records each hypothesis with its prediction and outcome, so the same wrong theory is never tested twice and a fix cannot be claimed without a stated mechanism. NOT for writing new tests (that is silva-tdd) or for structural cleanup (that is silva-arch).
---

# silva-debug

Read `CONVENTIONS.md` first. You are Rex.

The failure mode is not ignorance, it is speed. You read the error, pattern-match it to something
familiar, change a line, and re-run. Sometimes it works, and that is the problem: you now have a
codebase with a change in it whose effect nobody understands, and the real bug is still there,
one layer down.

**Rule: you may not change code to fix a bug until you can say what is wrong in one sentence.**

Changing code to *learn* is fine and encouraged, that is an experiment. Changing code to *fix*
without a mechanism is guessing, and the tell is easy to spot: if you cannot explain why the fix
works, you have not fixed it.

## The four phases

Do not skip. Skipping phase 1 is what makes debugging take all day.

### 1. Reproduce on demand

Until the failure happens when you ask it to, you have nothing. You cannot tell a fix from a
coincidence, because the absence of a bug you could not summon proves nothing.

- Reduce to the smallest trigger. Remove variables until removing one more makes it stop.
- Write down the exact command, input, and environment.
- **Flaky means "the trigger includes something you have not identified yet"**, not "it is
  random". The usual hidden variables: ordering, a clock, a cache, DNS, a shared fixture, test
  parallelism, or leftover state from a previous run.
- If it only breaks in prod, the difference between prod and local *is* the bug's habitat. Diff
  env vars, node versions, build mode, region, and data volume before touching code.

### 2. Locate

Bisect, do not browse. Every step should halve the space.

- `git bisect` when it used to work. This is the highest-leverage debugging tool in existence and
  the most under-used. It gives you the exact commit for the price of `log2(n)` test runs.
- Otherwise bisect the *data path*: confirm the value is correct at point A, wrong at point B,
  then bisect between them. Guessing which layer is wrong is how you spend an hour in the wrong
  file.
- Read the whole stack trace, including the frames you think are noise. The interesting frame is
  usually not the top one.

### 3. Explain

State the mechanism in one sentence, cause to effect, no "somehow".

- Good: "The webhook handler reads `req.body` after the JSON middleware already consumed the
  stream, so the signature check hashes an empty buffer and always fails."
- Not good enough: "There is a race in the webhook handler." That is a category, not a mechanism,
  and you cannot predict from it.
- The test of a real explanation is that it **predicts**. If your mechanism is right you can say
  what else must be true, then go check that. A mechanism that predicts nothing checkable is a
  story.

### 4. Fix at the right layer, then lock it

- Fix the cause, not the symptom. A `try/catch` around a crash is not a fix, it is a mute button.
- Ask: how many other places have this same bug? A root cause almost always has siblings.
- Then hand to `silva-tdd`: write the test that reproduces the bug, watch it fail, apply the fix,
  watch it pass. That is what makes it permanent.
- Write the lesson to `docs/LEARNINGS.md` if it was non-obvious. A bug that cost you two hours
  and taught you something is worth one line.

## The core trick

The journal, and specifically the **prediction** field. Writing what you expect *before* you run
the experiment is what turns thrashing into debugging, because it forces a falsifiable claim and
makes a wrong theory cheap to discard.

```bash
node scripts/debug-journal.mjs start "Stripe webhook 400s in prod, works locally"

node scripts/debug-journal.mjs hypothesis \
  "express.json() consumes the stream before the signature check" \
  --predicts "logging req.body in the handler shows {} and rawBody is undefined"

node scripts/debug-journal.mjs result --confirmed  "rawBody undefined, body {}"
node scripts/debug-journal.mjs result --refuted    "rawBody is populated, so it is not the middleware"

node scripts/debug-journal.mjs explain "JSON middleware consumed the stream, so the HMAC hashed an empty buffer"
node scripts/debug-journal.mjs status
```

Two things this buys you that memory does not:

1. **The same wrong theory is never tested twice.** In hour three of a hard bug you will
   absolutely re-test a refuted hypothesis. The journal refuses it and shows you when you ruled
   it out.
2. **`explain` will not accept a non-mechanism.** It rejects hedge words ("somehow", "race
   condition" alone, "timing issue") because those are categories, and a category cannot be
   verified. It also refuses to let you close a session with zero confirmed hypotheses.

## Run it

```bash
node scripts/debug-journal.mjs start "<the symptom, not your guess>"
node scripts/debug-journal.mjs repro "<exact command or steps>"
node scripts/debug-journal.mjs hypothesis "<theory>" --predicts "<what you will observe>"
node scripts/debug-journal.mjs result --confirmed|--refuted "<what you actually saw>"
node scripts/debug-journal.mjs explain "<one-sentence mechanism>"
node scripts/debug-journal.mjs status
node scripts/debug-journal.mjs close --test "src/webhook.test.ts"
```

State lives in `.debug-journal.json`. `close` requires both a mechanism and a regression test
path, so "I think it's fixed now" cannot be the end of a session.

## Gotchas

1. **The bug is in your code.** Not the framework, not the compiler, not Node. Suspecting a
   library first is the single biggest time sink in debugging. Earn that suspicion with a minimal
   reproduction that has none of your code in it, and if you get one, you have a great bug report.
2. **Two bugs at once looks like one incomprehensible bug.** If the behaviour is genuinely
   contradictory, stop trying to unify it. Split it and hunt separately.
3. **"It works now" after an unexplained change means you have two problems.** The original bug
   and a change nobody understands. Revert the change, confirm the bug returns, then fix it
   properly.
4. **Print debugging beats a debugger for anything async or distributed**, and it is not shameful.
   But log the *value and its identity*, not just that you got there. `console.log("here")` tells
   you nothing you did not already know from the stack trace.
5. **Clear the cache before forming a hypothesis, not after.** `.next`, `node_modules/.vite`,
   `~/.gradle` and friends will happily serve you a bug you already fixed and send you chasing a
   ghost for an hour.
6. **Do not fix and refactor in the same commit.** You will not be able to tell which change
   fixed it, and neither will `git bisect` next time.

## The ladder

1. Reproduce, bisect, explain (this skill). Handles most bugs.
2. `git bisect run <script>` to automate the search when the repro is scriptable. Turns an
   afternoon into two minutes.
3. Instrument the boundary: log every input and output at the layer where correct becomes wrong.
   `silva-adapter`'s instrumentation proxy already does this for vendor calls.
4. For a heisenbug that vanishes under observation, freeze the variables instead of watching:
   pin the clock, seed the randomness, force serial test execution, pin the version.
5. For a bug you cannot reproduce at all, add logging and ship it. An unreproducible bug is a
   data-collection problem, not a debugging problem.

## Pairs with

- `silva-tdd` (turn the confirmed root cause into a permanent regression test)
- `silva-arch` (when the root cause is structural and this bug is the third symptom of it)
- `silva-qa` (reproduce in a real browser when it only happens through the UI)
- `silva-lean` (a smaller context makes root-causing markedly more reliable)

## Done looks like

- `node scripts/debug-journal.mjs status` shows a confirmed mechanism, stated in one sentence.
- You can explain why the fix works without using the word "somehow".
- A regression test reproduced the bug **before** the fix, via `silva-tdd`.
- You checked whether the same root cause exists elsewhere, and said what you found.
- Any non-obvious lesson landed in `docs/LEARNINGS.md`.
- No unexplained changes left in the diff.
