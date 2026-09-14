---
name: silva-arena
description: Run the same task four ways in parallel across Claude, Codex, Grok and a second Claude, then pick the strongest as the base and graft the best parts of the losers into it. Use when the user says "arena this", "try a few approaches", "which way should we build this", "I don't want to lock in the wrong shape", "give me options", "bake it off", or when a design decision is expensive to reverse and one attempt would settle it by accident. Each lane gets its own git worktree so nobody writes over anybody. Adapted from Lauren Tan's pstack (arena) via ericlitman/open-pstack, wired to the four CLIs already signed in on this machine. NOT for a task with one obvious shape, where four attempts is four times the cost for the same answer. NOT for attacking a plan that already exists, which is the devil-advocate agent.
---

# silva-arena

Read `CONVENTIONS.md` first. You are Rex.

One attempt at a hard design does not pick the best shape, it picks the first shape. The cost of
that is invisible, because you never see the three you did not build. An arena makes them visible
for the price of some tokens.

**When NOT to do this.** The shape is obvious. The task is mechanical. The thing is cheap to
redo later. Four lanes on a job with one right answer is bloat, and `silva-lean` exists to kill
exactly that. Say so and just build it.

## What is actually installed here

All four CLIs are signed in on this machine, checked 14 Sep 2026:

| Lane | Command | Notes |
| --- | --- | --- |
| `claude` | `claude -p` | 2.1.270. Runs natively inside Claude Code as a subagent instead. |
| `codex` | `codex exec` | 0.145.0, on the ChatGPT subscription, no API key. |
| `grok` | `grok` | 1.0.5. |
| `gemini` | `gemini -p` | 0.42.0. |

Each lane bills its own subscription. Four lanes on a large task is a real spend, so say what it
will cost before you fan out, not after.

## Phase A: frame it, because the prompt is the contract

Every lane gets the identical prompt. Whatever you leave out, you leave out four times.

1. **Name the artifact.** One file, one module, one design doc. Not "improve the thing".
2. **Write the rubric before you see any output.** Three to six criteria you could grade a
   stranger's work against. This is the single step people skip, and skipping it means you pick
   the candidate that reads nicest rather than the one that is best. The candidates never see
   the rubric. It is the judge's tool, not theirs.
3. **Point every lane at the same grounding.** A file path, not a paste. Pointers beat dumps.
4. **Give every lane its own worktree.** Two writers in one directory is not an arena, it is a
   merge conflict wearing a costume.

```bash
node scripts/arena-setup.mjs "saved-filters" --lanes 4
```

That creates four worktrees off the current HEAD, prints the exact launch command per lane, and
writes a `RUBRIC.md` stub you fill in before launching.

## Phase B: fan out

Start every lane at once, in the background. A lane that waits on the one before it is not
parallel, it is a queue that costs four times as much.

Each lane returns two things: the artifact, and a short rationale naming what it considered and
rejected. The rejections are often worth more than the code.

If a lane dies, carry on with three and record the dropout. Never quietly swap in a different
model and pretend the panel was complete.

## Phase C: cross-judge

When every lane is done, send one read-only judge the rubric and the candidate paths. Use a
provider that did not write the candidate you expect to win, because a model grading its own
output is not a judge, it is a mirror.

The judge scores criterion by criterion and recommends a base with reasons.

## Phase D: pick the base

Read every candidate end to end yourself before looking at the judge's verdict. Score against the
rubric criterion by criterion, not on feel.

Then compare with the judge. Agreement confirms it. Disagreement means either one of you is
biased or the rubric was ambiguous, and both are worth knowing before you commit.

Pick on one question: **which one can the next person extend without breaking it.** Tie goes to
the smaller API and the cleaner boundary.

## Phase E: graft

Walk the losers once more. The signal is usually one or two things each, not most of it. A better
error path. A type that makes an illegal state unrepresentable. A test that catches something the
base missed.

Fold each graft in by hand as if it had been there from the start. Do not paste. The result has to
hold together under one mental model or you have built a committee.

Record what you grafted, from where, and what you rejected and why.

**Two shortcuts worth knowing.** If all four converge on the same shape, that is a strong signal:
ship the consensus and skip the graft. If all four wildly diverge, Phase A was under-specified.
Reframe and re-run rather than averaging four different answers into mush.

## Phase F: verify

The synthesized result gets the same scrutiny as anything else. Run it. `silva-qa` if it is UI,
`silva-tdd` to lock the behaviour, the real app on `:4321` if it is Mission Control.

If verification finds something the arena missed, either the frame was wrong or you skipped a
graft that caught it. Go back, do not paper over.

## Clean up

```bash
node scripts/arena-setup.mjs "saved-filters" --clean
```

Worktrees are cheap to make and easy to forget. Four of them per arena across a month is real disk
and a confusing `git worktree list`.

## What you hand back

The synthesized artifact, plus a short note naming: the base and why, each graft and its source,
what you rejected and why, any dropped lane, and the verification result. Not a transcript.

## Where this came from

Lauren Tan's pstack `arena`, ported to Claude Code by Eric Litman as `open-pstack` and installed
here untouched. `/pstack:arena` is her version with the full provider-dispatch contract. This one
trades that machinery for worktrees plus the four CLIs that are actually signed in here.
