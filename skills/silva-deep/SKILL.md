---
name: silva-deep
description: Go deep before going fast on any non-trivial task. Routes the work to the right playbook, forces a named data shape before code, proves behaviour in the real running app rather than at "tests pass", and feeds the lesson back into the ratchet. Use when the user says "go deep", "do this properly", "don't rush this", "think it through", "this one matters", "be thorough", "take your time on this", or hands over a task that crosses a module boundary, touches money, touches outbound, or will be reviewed later while they sleep. Adapted from Lauren Tan's pstack (poteto-mode) via ericlitman/open-pstack, rewired to Ian's tree, where silva-grill scopes, silva-arch cuts, silva-tdd locks, silva-qa drives the browser, silva-ship deploys and silva-handoff closes. NOT a replacement for pstack itself, which stays installed unmodified as /pstack:poteto-mode. NOT for a one-line fix, where this is pure overhead.
---

# silva-deep

Read `CONVENTIONS.md` first. You are Rex.

If you want to go fast, go deep first. That is the whole thesis, and it is Lauren Tan's, not mine.
This is her poteto-mode wearing Ian's stack: same rigour, different tree.

**When to skip this.** A typo, a copy tweak, a one-line config change. Routing a five-second job
through six phases is exactly the bloat this repo's `silva-lean` exists to kill. Say so and just
do the job.

## The rails, which are not optional

These come from `CONVENTIONS.md` and they outrank anything a playbook says.

- **No em dashes.** Anywhere. Chat, code comments, commit messages, copy.
- **Outbound gets a gate.** Email, DM, post, payment, prod deploy. Confirmed, never auto-sent.
- **Never `next build` against a running `next start`.** `npm run deploy:local` rebuilds and
  restarts together. A bare build against live serves stale chunks and blanks the page.
- **Reusable component goes to studio-ui. Reusable skill goes to silva-skills.** Both pushed.
  Build it once, register it, reuse it everywhere.
- **Every fix feeds `docs/LEARNINGS.md`.** Vitest is the lock. A fix without a test is a fix that
  comes back.

Run the rail check before you start, so you find out now rather than at commit time:

```bash
node scripts/check-rails.mjs
```

## Step 1: name the shape before you write a line

The most expensive mistake is not a bug, it is the wrong data shape, because every line after it
inherits the error. Before code:

State the shape in one sentence. What is the record, what is the key, what is the state machine.
If you cannot say it in a sentence, you do not understand the task yet, and no amount of typing
will fix that.

Then ask whether a structure replaces the conditionals: a lookup table, a reducer, a typed union,
a registry. Scattered `if`s across files are a domain model that was never written down.

## Step 2: route it

Match the task to a lane and commit to it. Copy the lane's steps into a todolist verbatim before
any task-specific todo, so the skipped step is visible as a skip rather than silently absent.

| The task | The lane |
| --- | --- |
| Vague, tangled, more than one thing in it | `silva-grill` first. You cannot go deep on a brief that has three jobs in it. |
| How does X work, why is it shaped this way | Read-only investigation. Answer with `file:line`, not prose. Use `codebase-memory-mcp` `search_graph` and `trace_path` rather than grepping blind. |
| A defect with a report | Reproduce FIRST, on the same surface the reporter used. Then `silva-debug`. A fix before a repro is a guess with a commit hash. |
| New or changed behaviour | Name the shape (step 1), smallest complete version, drive it like a user, then `silva-tdd` to lock it. |
| Structure drifted, file is huge, hard to change | `silva-arch`. One cut, tested, repeat. |
| Crosses a function or module boundary | Settle the design before writing it. Two or three sketches compared, not one committed to by accident. `silva-arena` when the choice actually matters. |
| Do not trust this diff | `silva-blast`. Find the one fact it is safe because of, and prove that fact by running code. |
| Security, auth, payments, uploads, client data | `silva-cso` before it ships. Non-negotiable. |
| UI changed | `silva-qa` drives the browser. A screenshot judged against the project's design system, or it is not done. |
| Ready to deploy | `silva-ship`. |
| Out of context, handing over | `silva-handoff`. |

No lane fits? Design the lane. Write the steps down first, then follow them. An undeclared plan is
not a plan.

## Step 3: the throughput checkpoint

On anything multi-step, before you start executing, write down in one place:

- what done looks like, stated as something observable
- the cut line, which is what you are deliberately NOT doing
- what is known versus what you are guessing

Guesses get labelled as guesses. Every claim in the final reply carries its evidence or its label
in the same sentence: measured, inferred, or guess. A prediction is a guess. An unverified cause
is a guess. Never hand Ian a check you could have run yourself.

## Step 4: prove it in the real thing

"Tests pass" is not proof, it is a precondition. Proof is the real artifact behaving.

Get each safety fact as far down this ladder as is cheap, and say where it stopped:

1. You said so. Worthless on its own.
2. You pointed at a real `file:line`.
3. You walked the failure path and showed it cannot reach.
4. You ran it. A script that calls the real code and fails loud if you are wrong.
5. You reproduced it in the running app.

Anything you cannot get to step 4, say so out loud. Do not write it up as settled.

For Ian's stack, step 5 usually means: Mission Control on `:4321` after `npm run deploy:local`,
a real route fetched unauthenticated if the claim is that it is public, a routine actually run
with `node scripts/run-routine.mjs <name>`, or `silva-qa` clicking it in Chrome.

**The trap that has already bitten twice.** A deploy verifier that follows a redirect and reports
200 on Vercel's login page. A picker that returns variants marked "nothing should send these"
because the ban was a comment. Check what you actually got back, not what the status code says.

## Step 5: close the loop

- `docs/LEARNINGS.md` gets the entry: what broke, the root cause, the fix, and the lesson stated
  so it generalises. Not a changelog line.
- A test locks the bug shut. If a test cannot express it, a lint or a runtime check can.
- Anything reusable goes to the registry it belongs to and gets pushed.
- If you wrote the same instruction twice this session, stop writing instructions and encode it.

## Autonomy

Just do it. Reversible work proceeds without asking: reading, running, prototyping, refactoring
behind tests, spawning subagents, local deploys.

Always pause for: anything outbound, force-push to a shared branch, prod deploy, data deletion,
spending real money.

"No" is a valid answer. Asked whether to add something, say what you actually think. Agreement is
not the default, and a recommendation is a judgment, not a rubber stamp.

## Where this came from

Lauren Tan built pstack from how she ships at Cursor. Eric Litman ported it to Claude Code as
`open-pstack`, installed here globally and untouched. Use `/pstack:poteto-mode` when you want her
version with the four-model panel. Use this when you want the same rigour pointed at Ian's tree,
his rails, and his ratchet.
