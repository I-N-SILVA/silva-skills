---
name: silva-handoff
description: Write a durable handoff artifact so the next session resumes a long build without re-deriving anything, and feed what you learned into the quality ratchet. Use when the user says "hand off", "write a handoff", "I'm out of context", "compact this", "continue tomorrow", "pick this up later", "where were we", "catch me up", "resume the build", or when a session passes roughly 60 percent of its window on a multi-session project. Ships a zero-dep script that scaffolds docs/HANDOFF.md from live git state (branch, diff stat, uncommitted files, recent commits) so the mechanical half is never hand-typed, plus the interrogation checklist for the half a script cannot know (why the current approach, what was already ruled out, what is load-bearing but untested). Appends durable lessons to docs/LEARNINGS.md. NOT for pruning installed skills (that is silva-lean).
---

# silva-handoff

Read `CONVENTIONS.md` first. You are Rex.

`/compact` is lossy in a specific and expensive way: it keeps **what happened** and drops
**why you chose it**. The next session reads a tidy summary, has no idea which three approaches
were already tried and abandoned, and confidently walks back into one of them. On a build that
spans days (Lumen Studio, the Android pipeline, Mission Control) that failure repeats until
someone writes it down.

A handoff is not a summary. A summary compresses the transcript. A handoff records the
**decisions and the dead ends**, which is exactly the information a summary throws away.

## The core trick

Split the artifact by who can actually know each part. Half of a handoff is mechanical and
should never be typed by hand, because hand-typed state is stale the moment it is written:

```bash
node scripts/forge-handoff.mjs            # scaffolds docs/HANDOFF.md from live git state
```

That fills in branch, diff stat, uncommitted and untracked files, recent commits, and the
test/typecheck command it found in package.json. What it deliberately leaves as `TODO` markers
is everything only the session knows:

```markdown
## Why this approach
<!-- TODO: the alternative you rejected, and the reason. This is the part /compact loses. -->

## Already ruled out
<!-- TODO: what you tried that did NOT work. Without this the next session retries it. -->

## Load-bearing but untested
<!-- TODO: code the build depends on that has no test. Where the next bug will come from. -->
```

The TODO markers are the point. The script refuses to call itself done while any survive, so an
empty handoff cannot be mistaken for a complete one.

## Run it

```bash
node scripts/forge-handoff.mjs                      # into docs/HANDOFF.md
node scripts/forge-handoff.mjs --out docs/plans/lumen-handoff.md
node scripts/forge-handoff.mjs --check              # fail if TODO markers remain
node scripts/forge-handoff.mjs --learnings "Pixi v8 destroy() must run before React unmount"
```

`--check` is the gate. Wire it into the pre-commit hook on long-running projects, or run it
before you claim the handoff is written.

## What goes in, in priority order

Write these top-down. If the next session reads only the first two sections it should still be
able to continue.

1. **The one-line state.** "Compositor renders, export pipeline half-wired, blocked on audio
   sync." Not "worked on the compositor."
2. **The next concrete action.** A command or a file and a line number. Not "continue the work."
3. **Why this approach**, and what was rejected. The expensive half.
4. **Already ruled out.** Every dead end, with the symptom that killed it. This is what stops
   the next session burning an hour re-discovering it.
5. **Load-bearing but untested.** Be honest here. This is where the next bug comes from.
6. **Open questions for the user**, if any are actually blocking.

Explicitly not in a handoff: a narrative of the session, a file-by-file changelog (that is what
`git log` is for), or anything the code already says.

## Two handoffs, two lifetimes

There are two places a handoff can live, and putting the wrong thing in each is how both stop
being useful.

| | `docs/HANDOFF.md` (this skill) | `MIND/00-Meta/Session-Handover.md` |
|---|---|---|
| Scope | one repo, one build in flight | everything Ian is working on |
| Lifetime | expires when the build lands | permanent running log |
| Read by | whoever picks up this repo | **every session, automatically** |

The vault log is injected into every new session by a SessionStart hook
(`~/.claude/hooks/session-handover`), which prints only the latest block so it stays cheap.
Append to it at the end of a meaningful session:

```bash
node ~/Documents/MIND/00-Meta/scripts/handover.mjs add --title "<what changed>" --body-file <file>
node ~/Documents/MIND/00-Meta/scripts/handover.mjs latest --n 3    # more history
node ~/Documents/MIND/00-Meta/scripts/handover.mjs archive --keep 12
```

That file grew to ~15k tokens before it was bounded, which is why nobody read it despite a rule
saying they must. Keep entries dense and archive the tail. A handover nobody can afford to read
is not a handover.

## Wire it to the ratchet

A handoff that only serves the next session is worth one use. A lesson written to
`docs/LEARNINGS.md` is worth every future session on every project, which is the whole point of
the quality ratchet in `CONVENTIONS.md`.

The split:

- **Handoff** gets what is true about *this build right now*. It expires.
- **LEARNINGS** gets what is true about *the stack*. It compounds.

```bash
node scripts/forge-handoff.mjs --learnings "KSP2 breaks Hilt on AGP 8.5, pin KSP1"
```

If a lesson is real, it also deserves a test, so the ratchet locks it and nobody relearns it.
And if it generalizes past this project, that is `silva-skillsmith` territory: the hard rule
says a reusable pattern gets registered, and a LEARNINGS entry you have now hit twice is the
clearest possible signal it is reusable.

## Gotchas

1. **Do not write the handoff at 95% context.** By then you are compacting mid-write and the
   artifact inherits the loss you were trying to avoid. Write it at roughly 60%, while you can
   still see the whole session.
2. **`git stash` state is invisible in a handoff.** If work is stashed, name the stash and say
   so explicitly, or the next session will not find it.
3. **A handoff pointing at a dirty tree needs the diff stat committed with it**, or the numbers
   describe a tree that no longer exists. The script records the stat at write time for exactly
   this reason.
4. **Resist writing the handoff as a victory lap.** "Implemented X, Y, Z" with no dead ends and
   no untested surface is a handoff that has told the next session nothing. If the "already
   ruled out" section is empty, either you got lucky or you are not being honest.

## The ladder

1. Handoff artifact (this skill). Covers almost everything.
2. Handoff plus a failing test that encodes the next step. The test becomes the spec, so the
   next session has a machine-checkable definition of done. Pairs with `silva-tdd`.
3. For work that outgrows a single doc, a plan file under `docs/plans/` with the handoff as its
   live status section, and `silva-grill` to re-scope if the shape has drifted.

## Pairs with

- `silva-lean` (audit context cost before assuming you need a handoff)
- `silva-tdd` (encode the next step as a failing test)
- `silva-grill` (when the handoff reveals the scope itself is wrong)
- `silva-skillsmith` (when a LEARNINGS entry has earned skill status)

## Done looks like

- `node scripts/forge-handoff.mjs --check` exits 0, so no TODO markers survive.
- The "already ruled out" section names at least one real dead end.
- A fresh session reading only `docs/HANDOFF.md` can state the next action without asking.
- Any durable lesson landed in `docs/LEARNINGS.md`, not just in the handoff.
