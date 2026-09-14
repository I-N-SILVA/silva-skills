---
name: silva-blast
description: Work out what a change breaks somewhere else before it ships, then prove the one fact it is safe because of by running real code instead of writing a convincing paragraph. Use when the user says "what could this break", "blast radius", "is this safe to ship", "I don't trust this diff", "what else touches this", "will this break anything", or before merging a small change to something load-bearing. Walks the non-code blast surfaces that grep misses in Ian's stack, meaning config JSON read by routines, launchd jobs, API routes fetched by name, MCP servers, scheduled routines, publish lanes and the outbound gate. Adapted from Lauren Tan's pstack (blast-radius) via ericlitman/open-pstack, wired to the codebase-memory graph. NOT for deciding whether a change is a good idea, which is silva-grill or the devil-advocate agent. NOT a security review, which is silva-cso.
---

# silva-blast

Read `CONVENTIONS.md` first. You are Rex.

Listing the callers is not the job. You can grep those in a second and so can anyone. The job is
the breakage grep will not show you.

## Do not trust your own writeup

A blast-radius writeup that sounds right is worthless, because it reads exactly as convincing
whether or not it is true. So do not hand back the writeup. Find the one or two facts the whole
thing depends on and prove them by running code.

### The evidence ladder

For each fact the change's safety rests on, get it as far down this list as is cheap, and say
where it stopped.

1. **You said so.** Worthless alone.
2. **You pointed at the line.** A real `file:line`, or the library's own source.
3. **You showed the bad case cannot happen.** You walked the failure path step by step and it
   does not reach.
4. **You ran it.** A script that calls the real code and fails loud if you are wrong.
5. **You reproduced it in the running app.**

Anything you cannot get to step 4, say so. Do not write it up as settled. Step 4 is usually one
small script that imports the same module the app ships and calls the exact function you are
worried about.

## Step 1: read the change properly

The diff, the symbols it adds, changes and deletes, and what it now does differently including
the part the diff does not spell out. A deleted default, a widened type, a changed sort order and
a newly-thrown error are all invisible in a green diff.

Use the graph rather than blind grep, because the graph knows about indirection:

```
search_graph(name_pattern: "<symbol>")     who declares it
trace_path(function_name: "<symbol>", mode: "calls")   who reaches it
```

If the project is not indexed, `index_repository` first. Grep is the fallback, not the default.

## Step 2: find the one fact it is safe because of

Most changes that look risky are safe because of a single fact. "This only drops cache entries
that were already dead." "Nothing generates these, so every call site is inert." Find that fact
and most of the maybes clear at once.

Spend your time here. A long list of hypotheticals is what you write instead of finding it.

## Step 3: walk the surfaces grep stops at

Generic ones: the JSON an API returns, a database column, a wire format, another language reading
the same bytes, a feature flag, code three hops downstream, teardown and unmount ordering, a
pinned library version with a local patch.

The ones specific to this stack, which is where the real damage lives:

```bash
node scripts/blast-surfaces.mjs
```

That reports, for everything in the current diff:

- **config JSON** read by name somewhere else, since a renamed key breaks a routine silently
- **routines** under `routines/` or `scripts/routines/` that consume the file
- **launchd plists** that reference the path, because a broken plist fails at login, not at build
- **API routes** fetched by string path, which no type system catches
- **MCP servers and skills** declaring the path
- **the outbound lanes**, because a change that touches drafting, approvals, publishing or the
  send queue can mail real strangers, and that is the one class you never discover in a test

Read what it prints as leads, not as an answer. It finds references. You decide what breaks.

## Step 4: be honest about each risk

Give every risk a real chance of happening and a real cost if it does. Keep the ones you
confirmed. List the ones you checked and cleared separately, because "I checked and it is fine"
is information and silence is not.

Cite a real `file:line`. A search that finds nothing is still an answer, so say that you ran it.
Never invent a caller or an API.

## Step 5: prove the one fact

Write the script, run it, paste what actually happened. If you cannot prove it cheaply, mark it
unproven and say so in the same sentence as the claim.

For this stack that usually means: the real route fetched with no credentials if the claim is that
it is public, `node scripts/run-routine.mjs <name>` if the claim is that a routine still runs,
`npm test` for the contract, `npm run deploy:local` then the browser via `silva-qa` if the claim
is about the app.

## Step 6: on a wide change, run it as an arena

Different models catch different real bugs. `silva-arena` with the same question across four lanes
finds more than one careful pass does. Worth it when the change is large or the cost of being
wrong is high, not on a two-line diff.

## What you hand back

- **What it does**, including the part that is not obvious from the diff.
- **The one fact it is safe because of.** State it, say which rung you got it to, show the proof.
  If you could not prove it, write unproven.
- **Risks.** Only real ones. Each names how it breaks, the `file:line`, how likely, how bad, and
  how to check.
- **Cleared.** What you checked and why it is fine.
- **Before you merge.** The cheapest test or repro that catches the real bug, including the script
  you wrote. Put that script in the repo, do not throw it away.

Then feed the lesson into `docs/LEARNINGS.md`, because a blast radius you found once by hand
should be a test the second time.

## Where this came from

Lauren Tan's pstack `blast-radius`, ported to Claude Code by Eric Litman as `open-pstack` and
installed here untouched. `/pstack:blast-radius` is her version. This one adds the graph lookup
and the non-code surfaces that actually break in Ian's repos.
