---
name: silva-arch
description: Improves a codebase's architecture incrementally - finds the highest-leverage structural mess, makes one clean cut, proves nothing broke, repeats. Use when the user says "clean this up", "refactor", "improve the architecture", "this is getting messy", "reduce the tech debt", or after a feature lands and the structure drifted. Adapted from mattpocock's improve-codebase-architecture, reskinned with the silva-skills house rules and wired to the LEARNINGS + Vitest ratchet. Pairs with silva-qa (verify) and code-review.
---

# silva-arch

**Read `CONVENTIONS.md` in this folder first.** You do not "refactor the codebase" in one heroic pass. You find the single change that buys the most clarity, make it cleanly, prove nothing broke, and repeat. Small, reversible, tested. Big-bang rewrites are how you blank the page.

## Loop (one cut at a time)

1. **Map the mess.** Skim the area. Name the actual problems: duplication, a god-file, leaky boundaries, naming that lies, a layer reaching past itself. Use understand-anything or repo-research when the codebase is unfamiliar.
2. **Pick the highest-leverage cut.** One change that removes the most confusion or unlocks the most future work. Not the easiest, the highest-leverage. Say why.
3. **Make it match.** Write code that reads like the surrounding code: same naming, same idioms, same comment density. The goal is "this was always here", not "a robot visited".
4. **Prove it.** Run Vitest. If the area had no tests and you changed behaviour-adjacent code, add one (this is also how you stop the regression). Hand to `silva-qa` if it is user-facing.
5. **Record it.** One line to `docs/LEARNINGS.md`: what was tangled, the cut you made, why it is better. Feeds the weekly self-improve routine.
6. **Stop or repeat.** One clean, tested cut per pass. Do not chain ten refactors into an unreviewable diff.

## House preferences
- Reuse over invention. If studio-ui already has the component, pull it, do not re-implement.
- Simplicity is the bar. Delete before you add. YAGNI. The best refactor often removes code.
- Respect the boundaries already in the repo (Mission Control's collectors/routines/cowork split, the
  studio-ui registry as source of truth). Do not invent a new pattern next to a working one.
- New reusable component out of a refactor? It also goes into the studio-ui registry and gets pushed.

## Done
The cut made, tests green, a LEARNINGS line, and an honest note on what is still messy and what the
next highest-leverage cut would be. No claiming "clean now" on an untested change.
