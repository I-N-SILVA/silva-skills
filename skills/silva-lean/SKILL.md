---
name: silva-lean
description: Audit and cut what your agent setup costs in permanent context, then keep sessions cheap while they run. Use when the user says "why is this session so slow", "context is filling up", "audit my skills", "what is eating my context", "too many skills installed", "prune my skills", "reduce token usage", "make this cheaper", "am I over the skill budget", or when a long build starts degrading and compacting. Ships a zero-dep audit script that reads Claude Code's own skillUsage telemetry from ~/.claude.json, ranks every installed skill by the tokens it costs every single session against the 1 percent skill-listing budget, and flags the ones that have never fired, gone stale, broken into dangling symlinks, or are installed twice. Also carries the narration-stripping and delegation rules that keep a running session lean. NOT for speeding up code (that is silva-arch) or for session handoff (that is silva-handoff).
---

# silva-lean

Read `CONVENTIONS.md` first. You are Rex.

Most "my agent got dumb" problems are context problems, not model problems. Two different
costs, and people confuse them constantly:

| Cost | When you pay | Size |
|---|---|---|
| **Skill listing** (every installed skill's `description`) | Every session, always, whether it fires or not | small each, brutal in aggregate |
| **Skill body** (the SKILL.md content) | Only when the skill actually loads | large, and lazy, so mostly fine |

The listing is the one that hurts, because it is permanent and invisible. Claude Code allots
roughly **1% of the context window** to it. Blow past that and the listing gets truncated,
which means skills silently stop triggering. The failure mode is not an error. It is a skill
that just never fires again and you assume it is broken.

Measured on this machine (2026-07-31), before any pruning:

```
skill listing total : 4454 tokens
budget (1%)         : ~2000 tokens   (200k window)
x OVER by 2454 tokens (223% of budget)

14 skills have never fired, costing 2348 tokens every session
5 broken installs (dangling symlinks) still occupying listing slots
12 subagent definitions: ~9596 more tokens
```

Over half the listing spend was on skills that had never once been used.

## The core trick

Stop guessing which skills you use. Claude Code already records it. `~/.claude.json` carries a
`skillUsage` map:

```json
{
  "skillUsage": {
    "frontend-design":  { "usageCount": 18, "lastUsedAt": 1783894962093 },
    "silva-motion":     null,
    "supabase":         { "usageCount": 1,  "lastUsedAt": 1770908102871 }
  }
}
```

`usageCount: 0` or no entry at all means that skill has never fired. That is not an opinion
about whether it is useful, it is a fact about whether it has earned its permanent cost. Join
that against the installed set and the prune list writes itself.

Two gotchas in reading it, both of which will silently give you wrong answers:

1. Keys are not always the folder name. Plugin and namespaced skills appear as `plugin:skill`
   or `telegram:access`. Match on the **last colon-separated segment**, or half your installed
   skills look unused when they are not.
2. A missing key and `usageCount: 0` mean the same thing but read differently in code. Treat
   absent as zero.

## Run it

```bash
node scripts/audit-context.mjs                    # audit against a 200k window
node scripts/audit-context.mjs --window 1000000   # against a 1M window (the budget scales)
node scripts/audit-context.mjs --stale-days 60    # tighten what counts as stale
node scripts/audit-context.mjs --prune            # print removal commands, executes nothing
node scripts/audit-context.mjs --json             # machine-readable, for a routine
```

It reports, per scope (global and project): listing tokens, usage count, days idle, broken
installs, cross-scope duplicates, subagent definition cost, and MCP server count.

`--prune` **prints** commands and deletes nothing. Removing installs is destructive and goes
through the confirmation gate like anything else that changes the user's machine.

## The five cuts, in order of payoff

1. **Delete what never fired.** Biggest single win, zero risk, and the telemetry makes it a
   fact rather than an argument. On this machine that was 2348 tokens.
2. **Fix broken installs.** The skills.sh CLI symlinks by default, so removing or moving a
   source leaves a dangling link. It still occupies a listing slot and resolves to nothing.
3. **Move project skills out of global.** A skill that only makes sense in one repo belongs in
   that repo's `.claude/skills`. `node install.mjs add <name>` is project-scoped by default now,
   and `--global` is the deliberate opt-in. Install globally only the `core` profile.
4. **Audit MCP servers, not just skills.** Every enabled server's **tool schemas** load into
   context. This is usually the largest hidden cost in a heavy setup and the one nobody looks
   at, because it never appears in a skill listing. Enable servers per project. If a session
   surfaces 200+ deferred tools, that is the bill.
5. **Trim subagent definitions.** 12 agents at ~9600 tokens is a real line item. Agents you
   invoke once a quarter should not be global.

## Keeping a running session lean

The audit is the one-time fix. These are the habits that stop context refilling:

- **Strip narration.** Do not restate the plan, re-describe a file you just read, or summarize
  what you are about to do. Say the answer, make the edit. Preamble is the single most common
  source of self-inflicted context bloat, and it compounds because every later turn re-reads it.
- **Delegate wide searches.** A fan-out search across many files should go to a subagent, which
  returns the conclusion instead of dumping every file into the main context. The point is not
  parallelism, it is that the file contents never enter your window.
- **Read narrowly.** Reach for the offset and limit parameters. Reading 2000 lines to check one
  function signature is the same mistake as `SELECT *`.
- **Never re-read to verify an edit.** The edit tool errors if it failed. Re-reading a file you
  just wrote buys nothing and costs the whole file.
- **Grep before you read.** Locate first, then read the hit, not the file.

## The ladder

When the audit is not enough:

1. **Split by profile.** Stop treating "installed" as one bucket. `node install.mjs list` shows
   the lanes; install `core` globally, everything else per project.
2. **Compact deliberately, not reactively.** `/compact` is lossy. If a build is long enough to
   need it, you want `silva-handoff` writing a durable artifact instead, so the next session
   starts from a real document rather than a lossy summary.
3. **Raise the window.** A 1M-context session gets a ~10k listing budget, so the same installed
   set that is 223% over on 200k sits at 45% on 1M. This buys headroom, it does not fix a set
   full of skills that never fire.

## Pairs with

- `silva-handoff` (when the session is long enough that pruning is not the problem)
- `silva-skillsmith` (it refuses to write a skill whose technique bucket is empty, which is
  where the bloat comes from in the first place)
- `silva-debug` (a smaller context makes root-causing dramatically more reliable)

## Done looks like

- `node scripts/audit-context.mjs` reports the skill listing **within** the 1% budget for the
  window you actually run.
- Zero broken installs, zero cross-scope duplicates.
- Every globally installed skill has either fired at least once or a stated reason it is there.
- You can name the MCP servers enabled globally and justify each one.
- Reported with the real numbers, before and after. "Feels faster" is not the gate.
