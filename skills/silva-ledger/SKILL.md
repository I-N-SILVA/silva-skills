---
name: silva-ledger
description: Record a work session on GitHub as a durable session-log issue plus one issue per next task, so the work history lives in the repo instead of in a chat transcript. Use when the user says "record this", "log this session", "put this on GitHub", "create issues for the next tasks", "handover on GitHub", "what did we do", "track this properly", "use GitHub properly", or at the end of any session that produced commits. Ships a zero-dep script that derives the whole mechanical record (commits, diff stat, unpushed count, uncommitted paths, newest LEARNINGS entry) from live git and gh, is idempotent by body marker so re-running updates in place, and dedupes next-task issues against what is already open. Dry run by default. NOT for writing the local handoff doc (that is silva-handoff, and this consumes its output).
---

# silva-ledger

Read `CONVENTIONS.md` first. You are Rex.

A chat transcript is not a work record. It vanishes, it is not searchable from a phone, and nobody
reviewing the repo in three weeks will ever see it. `silva-handoff` fixes the next-session problem by
writing `docs/HANDOFF.md`, but that file only helps someone who already has the laptop open and knows
to look. The repo is where the work should be legible.

This skill puts the session where the code is: one **session-log issue** per session, and one real
issue per next task, linked both ways.

## The split that makes it honest

Two halves, and they must come from different places:

| Half | Where it comes from | Why |
| --- | --- | --- |
| Mechanical | `git` and `gh`, read by the script | Hand-typed state is stale the moment it is written, and a model asked to summarise its own session writes something tidier and less true. |
| Judgement | `--next` flags and `docs/HANDOFF.md` | Only the session knows why an approach was chosen, what was ruled out, and what is actually next. |

The script **never invents a next task.** It reads them, in priority order, from `--next` flags, from
unresolved `<!-- TODO: ... -->` markers in `docs/HANDOFF.md` (exactly the ones `silva-handoff` leaves
open on purpose), and from a `## Next` or `## Open threads` section. If it finds none it says so and
tells you to pass them. An empty Next section is a true record; a fabricated one is worse than nothing.

## Run it

```bash
node scripts/forge-ledger.mjs                    # dry run. prints the exact issue bodies, creates nothing
node scripts/forge-ledger.mjs --status           # is this session already recorded?
node scripts/forge-ledger.mjs --apply            # write to GitHub
node scripts/forge-ledger.mjs --next "Fill the dark-desk moodboard" --next "Wire Soul ID" --apply
node scripts/forge-ledger.mjs --since <ref>      # override the commit range
```

**Dry run is the default, and `--apply` is the gate.** Per the house rules, anything that leaves the
machine gets confirmed first. Show Ian the dry run, get a yes, then apply. Do not skip straight to
`--apply` because the output "looks obvious".

## Idempotency, because a work log that duplicates itself is noise

Each issue body carries a marker: `<!-- silva-ledger:<branch>@<range-start> -->`. Before writing, the
script searches issue bodies for that marker and **edits in place** if it finds one.

The session id is branch plus the range start, not the date. A date collides when two sessions land on
one day, and a branch alone collides across a week of work on the same branch. Re-running after three
more commits updates the same issue with the fuller picture, which is what you want.

Next-task issues are deduped against every open issue by normalised title, including substring matches
in both directions, so "wire Soul ID" will not be filed next to an open "wire soul id for ian-silva".
Duplicates are reported as skipped with the issue number they matched.

## What it will not do

- **Never closes anything.** Closing is a human judgement about whether work is actually done. The
  script only opens and edits.
- **Never touches the default branch or opens a PR.** Recording is not shipping. That is `silva-ship`.
- **Never files a task it inferred.** See above.
- **Never invents a commit range.** Default is the merge base with the default branch, which is "the
  work of this branch". On the default branch itself it falls back to the last 20 commits and says so.

## Preflight tells you the actual fix

Each failure mode has one specific remedy, so the script names it rather than reporting "gh failed":
missing `gh`, not authenticated, a token without the `repo` scope (`gh auth refresh -s repo`), issues
disabled on the repo, or no GitHub remote resolved.

## The workflow this belongs to

```
work  ->  silva-handoff (docs/HANDOFF.md + docs/LEARNINGS.md)  ->  silva-ledger (GitHub)  ->  silva-ship
```

`silva-handoff` captures the judgement while it is fresh. `silva-ledger` publishes the record and files
the next tasks. `silva-ship` is the separate decision to release. Chain them, do not merge them: a
handoff written to be published gets sanitised, and the honest version is the useful one.

## Using GitHub properly, the short version

The habits this is built around, since the point is the practice and not the script:

- **One branch per line of work**, never commit straight to the default branch. Ian's repos use
  `feat/*` and `fix/*`.
- **Commit messages explain WHY.** The diff already shows what changed. A message that says
  "update route" costs a future reader a `git log -p`. State the problem, then the fix.
- **Issues are the unit of intent**, commits are the unit of change. If a next task matters, it is an
  issue, not a line in a chat log.
- **Labels are for filtering, not decoration.** This skill uses exactly two, `session-log` and
  `next-task`, and creates them if missing.
- **Push before the session ends.** An unpushed commit is a single point of failure sitting on one
  laptop. The ledger states the unpushed count for exactly that reason.
- **Secrets never enter a commit.** `gitleaks protect --staged` before committing; Mission Control
  already has the pre-commit hook.

## Checklist before you call it recorded

- [ ] Dry run reviewed by Ian, then `--apply`
- [ ] The session log lists the real commits, not a description of them
- [ ] Unpushed count is 0, or the ledger says why not
- [ ] Every next task is one Ian would recognise, from `--next` or a real TODO marker
- [ ] `docs/LEARNINGS.md` got the durable lesson (the ledger quotes it, it does not replace it)
