---
name: silva-arch
description: Improve a codebase's architecture incrementally by finding the highest-leverage structural cut, making it cleanly, proving nothing broke, and repeating. Use when the user says "clean this up", "refactor", "improve the architecture", "this is getting messy", "reduce the tech debt", "this file is huge", "why is this so hard to change", or after a feature lands and the structure drifted. Ships a zero-dep hotspot finder that ranks files by churn times size (where the structure actually taxes you, not just where the big files are) and detects files that always change together, which is a missing boundary. Adapted from mattpocock's improve-codebase-architecture, wired to the LEARNINGS + Vitest ratchet. NOT for fixing a bug (that is silva-debug) or for adding test coverage (that is silva-tdd).
---

# silva-arch

Read `CONVENTIONS.md` first. You are Rex.

You do not "refactor the codebase" in one heroic pass. You find the single change that buys the
most clarity, make it cleanly, prove nothing broke, and repeat. Small, reversible, tested.
Big-bang rewrites are how you blank the page and lose a week.

## The core trick

Stop picking the cut by feel, and stop picking the biggest file. Rank by **churn times size**.

A big file nobody touches is not a problem, it is furniture. A small file edited constantly is
not a problem either, it is just the config. The pain is where **both** are true: size is the
cost of understanding it, churn is how often somebody pays that cost.

```bash
node scripts/find-the-cut.mjs --top 15
```

Real output from Mission Control:

```
file                                          edits  lines    score
src/app/(create)/content-studio/page.tsx          4   1001     4004
scripts/gen-image.mjs                             5    478     2390
src/components/shell/nav.tsx                     20    113     2260
```

`nav.tsx` is only 113 lines and would never show up on a "biggest files" list, but 20 edits in
six months means its structure is being paid for constantly. That is a real candidate.

### The better signal: what changes together

```
COUPLED  (change together, so the boundary between them does not exist yet)

3x together (100% of the rarer one's commits)
    scripts/routines/threads-draft.mjs
    scripts/routines/x-draft.mjs
```

Two files that always change in the same commit are one concept wearing two filenames. That is
almost always a better cut than the biggest file, because extracting what they share shrinks
both and the duplication stops multiplying. Co-change is invisible if you only ever look at one
file at a time, which is why it is the thing worth automating.

## Run it

```bash
node scripts/find-the-cut.mjs                      # top 15, last 6 months
node scripts/find-the-cut.mjs --since 1.year --top 30
node scripts/find-the-cut.mjs --path src/lib       # scope to a subtree
node scripts/find-the-cut.mjs --json               # for a routine
```

## Loop (one cut at a time)

1. **Rank, then read.** Run the hotspot finder, then actually open the top candidate. A high
   score means "this structure taxes you often", not "this file is bad". Sometimes the honest
   answer is that a 1000-line page component is fine and the real mess is elsewhere. Say so.
2. **Name the lie.** The most useful question in a messy file: what does a name promise that the
   code does not deliver? A `utils.ts` that holds business rules, a `Button` that fetches, a
   `types.ts` with logic in it. Naming that lies is the cheapest thing to fix and it compounds.
3. **Pick the highest-leverage cut, and say why.** Not the easiest. One change that removes the
   most confusion or unlocks the most future work.
4. **Characterize before you cut.** If the area has no tests, write one that pins the CURRENT
   behaviour first, bugs included. That is a characterization test, and it is what makes the
   refactor safe: you are proving you changed nothing, which you cannot do with no baseline. Do
   not fix the bugs in the same pass.
5. **Make it match.** Write code that reads like the surrounding code: same naming, same idioms,
   same comment density. The goal is "this was always here", not "a robot visited".
6. **Prove it.** Run Vitest. Hand to `silva-qa` if it is user-facing.
7. **Record it.** One line to `docs/LEARNINGS.md`: what was tangled, the cut, why it is better.
8. **Stop or repeat.** One clean, tested cut per pass. Never chain ten refactors into an
   unreviewable diff.

## Gotchas

1. **Refactor and behaviour change in the same commit is the classic sin.** You will not be able
   to tell which one broke prod, and neither will `git bisect`. Separate commits, always, even
   when the fix is one line and obviously right.
2. **A file with high churn and a recent rename reads as brand new.** `git log --follow` tracks
   one file through renames; the bulk log this script uses does not. If a hotspot looks
   suspiciously fresh, check whether it was renamed.
3. **Do not extract an abstraction from two examples.** Two similar things are a coincidence,
   three are a pattern. Premature extraction produces a shared helper with five boolean flags,
   which is strictly worse than the duplication it replaced.
4. **Deleting beats extracting.** Check whether the messy code is even reachable before you
   restructure it. Dead code scores high on churn if it sits in a file that keeps changing around
   it.
5. **Coupled pairs across a layer boundary are load-bearing, not a bug.** An API route and its
   page changing together is normal. The signal you want is two files in the SAME layer that
   always move together.
6. **Do not invent a pattern next to a working one.** Respect the boundaries already in the repo
   (Mission Control's collectors/routines/cowork split, the studio-ui registry as source of
   truth). Two competing patterns is worse architecture than one imperfect one.

## The ladder

1. Hotspot ranking plus one cut (this skill). Handles most drift.
2. Coupled-pair extraction when co-change shows a boundary that does not exist yet.
3. `codebase-memory-mcp` (`search_graph`, `trace_path`) when the codebase is unfamiliar and you
   need the call graph before you dare touch it. Mission Control is indexed.
4. The strangler pattern for a boundary too big to cut in one pass: stand the new path up beside
   the old one, route callers over one at a time, delete the old path last. Never a big-bang
   swap.
5. If you find yourself wanting a rewrite, the answer is almost always that step 4 is the actual
   plan and you have not scoped it. Take it to `silva-grill`.

## House preferences

- Reuse over invention. If studio-ui already has the component, pull it, do not re-implement.
- Simplicity is the bar. Delete before you add. The best refactor usually removes code.
- A new reusable component out of a refactor also goes into the studio-ui registry and gets
  pushed. Hard rule.

## Pairs with

- `silva-tdd` (characterization tests before the cut)
- `silva-qa` (verify user-facing changes in a real browser)
- `silva-debug` (when the mess is the third symptom of one root cause)
- `silva-grill` (when the honest answer is that the scope is wrong, not the structure)

## Done looks like

- One cut, made and committed separately from any behaviour change.
- Tests green, and you state the command and the result.
- A `docs/LEARNINGS.md` line.
- An honest note on what is still messy and what the next highest-leverage cut would be.
- No claiming "clean now" on an untested change.
