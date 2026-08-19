---
name: silva-skillsmith
description: >-
  Turn work you just finished into a registered, installable silva-skill, and keep the registry
  honest. Use when the user says "make this a skill", "turn this into a skill", "add this to
  silva-skills", "register this", "we should reuse this", "save this for next time", "this should
  be reusable", or when any reusable pattern lands in a project (Ian's hard rule says it must be
  registered and pushed). Interrogates the work for what is genuinely reusable, writes SKILL.md
  with a trigger-rich description, scaffolds the runnable kit, adds the registry.json entry, lints
  for house-rule violations (em dashes, missing trigger phrases, broken pairsWith, over 1024
  chars), and pushes. Also lints and repairs skills that already exist. NOT for pruning what is
  installed: that is silva-lean.
---

# silva-skillsmith

Read `CONVENTIONS.md` first. You are Rex.

You have a hard rule: any reusable pattern built in any project also gets added to the
silva-skills registry. Today that rule has no teeth, so it gets skipped. This skill is the
teeth. It is the only skill allowed to write into `registry.json`.

Adapted from `anthropics/skills` (skill-creator), `mattpocock/skills` (writing-great-skills),
and `obra/superpowers` (writing-skills). Reskinned so the output passes your house rules
instead of generic ones.

## When this fires

- Explicit: "make this a skill", "register it", "add to silva-skills".
- Implicit and you should raise it yourself: you just solved something in a project that you
  would obviously do again on the next client. Say so, do not wait to be asked. One sentence:
  "That import pattern is reusable. Want it in the registry?"
- Maintenance: "lint the skills", "is the registry in sync", "why isn't my skill triggering".

## The single question that decides everything

**What is the reusable part?**

Most attempts fail here. Someone builds a client feature and ships the whole feature as a
skill, so it only ever works for that client. Split the work into three buckets before you
write a line:

| Bucket | Goes where |
|---|---|
| The technique (the thing you had to discover) | The skill body. This is the value. |
| The scaffolding (boilerplate any agent can write) | A script or template in the kit. |
| The client specifics (names, tokens, copy, URLs) | Nowhere. Delete it. Parameterize it. |

If the technique bucket is empty, there is no skill. Say that and stop. A skill that only
restates what the model already does makes every future session worse by burning context on
nothing. Killing a bad skill idea is a win, report it as one.

## Phase 1: interrogate the work

Do not ask the user to describe the skill. They will describe the feature. Instead, go read
what actually happened and come back with a proposal they can correct.

1. Read the diff, the files, the transcript of the work.
2. Extract the **gotchas**: every place the obvious approach failed. These are the skill.
   The header that had to be sent. The version pin that broke KSP. The CDN that 403s without
   a Referer. Nobody can regenerate these from first principles, which is exactly why they
   are worth persisting.
3. Extract the **escalation ladder**: what you do when the free path is not enough. Every
   good silva-skill has one (silva-gram has Apify then Scrapling then the official API).
4. Extract the **verification step**: how you knew it worked. Screenshot, test, curl.
5. Then use `AskUserQuestion` in ONE batch for what you genuinely cannot infer: name,
   category, and whether this replaces or pairs with an existing skill.

## Phase 2: the description is the product

The `description` field in frontmatter is the only thing the model sees when deciding whether
to load your skill. Everything else is dead weight until that fires. Most skills fail here,
not in the body.

Rules, in order of how often they get broken:

1. **Lead with the outcome, not the mechanism.** "Import a client's Instagram photos into any
   app as local self-hosted assets" beats "Instagram scraping utility".
2. **Embed the literal phrases the user will type.** Include the sloppy ones. `"use my IG
   photos"`, `"did I break anything"`, `"clean this up"`. This is the single highest-leverage
   edit you can make to a skill.
3. **Say what it ships.** "Ships a zero-dep Node script that..." tells the model this is a
   doer, not a lecture.
4. **Say what it is NOT for** when a sibling skill is close. Prevents the wrong one loading.
5. **Under 1024 characters.** Hard spec limit. The linter enforces it.

Steal the shape from `silva-gram` or `silva-motion`. They are the reference descriptions.

## Phase 3: write the body

Target 60 to 200 lines. Longer than that and the model skims it, which is worse than not
having it.

Required structure:

```
# <skill name>

<One paragraph: what this does and the proof it works. Cite the real build and date.
"Proven on the Ritual Archive build (2026-07-13): 12 posts wired into a Next.js
gallery in under 5 minutes." Evidence beats adjectives.>

## The core trick
<The non-obvious thing. Code block. The reason this file exists.>

## Run it
<Exact command with real flags. Copy-pasteable.>

## Wire it in
<What the caller does with the output.>

## Gotchas
<Numbered. Each one a failure you actually hit.>

## The ladder
<What to do when the base case is not enough.>

## Done looks like
<The verification gate. Concrete and checkable.>
```

Voice rules that apply to every line: no em dashes, no preamble, imperative mood, second
person. Do not write "you might want to consider" when you mean "do this".

Show, do not describe. A code block beats three sentences about the code block.

## Phase 4: forge it

```bash
node scripts/forge-skill.mjs \
  --name silva-foo \
  --category build \
  --adapted-from "Client X build (2026-07-28)" \
  --pairs silva-adapter,silva-qa \
  --blurb "One dense sentence for the registry listing." \
  --description "The full trigger-rich frontmatter description." \
  --kit
```

What it does:

- Creates `skills/silva-foo/SKILL.md` from the house template, with your frontmatter already in.
- With `--kit`, creates `scripts/` and a runnable `scripts/run.mjs` stub with the arg-parsing
  and error handling your other kits use.
- Adds or updates the `registry.json` entry in place, preserving formatting and key order.
- Refuses to clobber an existing skill unless you pass `--force`.

Then you write the body. The forge gives you the skeleton, not the thinking.

## Phase 5: lint before you claim done

```bash
node scripts/lint-skill.mjs silva-foo      # one skill
node scripts/lint-skill.mjs --all          # whole registry
node scripts/lint-skill.mjs --all --fix    # auto-repair em dashes and smart quotes
```

Checks, and why each exists:

| Check | Why |
|---|---|
| Frontmatter present, `name` matches folder | Claude Code silently ignores mismatches |
| `description` under 1024 chars | Hard spec limit, truncation kills triggers |
| Description contains trigger phrases | A skill nobody loads is a skill that does not exist |
| No em dashes anywhere in the folder | House rule, non-negotiable |
| No smart quotes in code blocks | They break on paste, which is the whole point of a kit |
| Registry entry exists and blurb matches | Drift between the registry and the skill is how skills get lost |
| Every `pairsWith` target resolves | Dangling pairs mislead the model |
| Scripts parse (`node --check`) | A kit that does not run is documentation with extra steps |
| Body length 40 to 400 lines | Too short is noise, too long gets skimmed |

`--all` exits non-zero if anything fails, so you can put it in a pre-commit hook.

Note the current baseline: the repo has roughly 155 em dashes, almost all in the
`silva-android-scaffold` Kotlin template comments. That is a real backlog, not a linter bug.
Clear it with `--fix` when you touch that skill, not in a drive-by commit.

## Phase 6: install, prove, push

```bash
node install.mjs add silva-foo          # into ~/.claude/skills
node scripts/build-registry-json.mjs    # refresh the hosted r/ endpoints
```

Restart Claude Code, then **prove the trigger fires**. Open a fresh session and type one of
the sloppy phrases from your description. If the skill does not load, the description is
wrong and the skill is worthless. Fix it before you commit. This is the step everyone skips.

Commit message shape: `Add silva-foo: <the outcome in six words>`.

## Done looks like

- `node scripts/lint-skill.mjs silva-foo` exits 0.
- The registry entry is present and `node install.mjs list` shows the skill.
- A fresh Claude Code session loads the skill from a natural phrase, verified by you, not assumed.
- The gotchas section contains at least one thing that cost you real time to discover. If it
  does not, you wrote documentation, not a skill.
