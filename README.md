# silva-skills

Ian's agent skill registry. The best ideas from the open-source skill repos
(mattpocock/skills, garrytan/gstack, heygen/hyperframes, anthropics/skills and more), reskinned in
the Rex voice, defaulted to Ian's stack, and wired into the workflows already running here. The
skills version of [studio-ui](https://github.com/I-N-SILVA/studio-ui): one source of truth,
installable anywhere.

`SKILL.md` is an open standard, not a Claude Code format. These skills install into any agent that
reads it.

> New here or want the plain-English version? Read **[GUIDE-FOR-HUMANS.md](GUIDE-FOR-HUMANS.md)**:
> the whole Plyaz-stack (silva-platform/adapter/cms/storage/payments/notify + forge) explained
> with analogies, use cases, and examples. No jargon without a translation.

## Install

The standard path, works for anyone, no clone:

```bash
npx skills add I-N-SILVA/silva-skills --skill silva-grill
npx skills add I-N-SILVA/silva-skills --skill silva-tdd,silva-debug
npx skills add I-N-SILVA/silva-skills --list          # see everything available
npx skills add I-N-SILVA/silva-skills --skill silva-qa --agent '*'
```

Verified 2026-07-31: `--agent '*'` installs to `.agents/skills/` and symlinks into 56+ agents
(Codex, Cline, Cursor, Amp, Antigravity, Eve and the rest). `CONVENTIONS.md` is committed into
every skill folder specifically so it travels through this path too.

Or clone and use the local installer, which adds profiles and a context-cost report:

```bash
node install.mjs list                        # skills + profiles + verification status
node install.mjs add silva-grill             # into ./.claude/skills (this project)
node install.mjs add silva-grill --global    # into ~/.claude/skills (every session pays)
node install.mjs add --profile ship          # install a whole lane
node install.mjs cost                        # what your installed set costs in context
```

**Project-scoped is the default and `--global` is opt-in.** That is deliberate: every globally
installed skill's description sits in the skill listing of every session whether it fires or not,
and Claude Code budgets only ~1% of the context window for that listing. Blow past it and the
listing truncates, so skills silently stop triggering.

`add all` is gone for the same reason. Install a lane instead:

| Profile | Skills |
|---|---|
| `core` | skillsmith, grill, frontendmaster, lean. The only set worth installing globally. |
| `build` | platform, adapter, cms, storage, payments, notify |
| `ship` | tdd, qa, cso, ship, post |
| `research` | radar, grill |
| `mobile` | android, android-scaffold, android-design, android-run, mobbin |
| `context` | lean, handoff, debug |

Run `node install.mjs cost` before and after. On this machine the global set was **4454 tokens,
223% of budget, with 14 skills that had never once fired**.

## What makes a skill "silva"

Every skill bundles [`CONVENTIONS.md`](CONVENTIONS.md) (the spice): Rex voice, no em dashes, PT-BR,
two-worlds wall, default stack (Next 14 + studio-ui + Vercel + Apify/Scrapling + Composio + Mission
Control), and cross-links to existing skills instead of reinventing them. That file is why a
generic skill becomes one of Ian's.

## Skills

Verification status is tracked per skill in [`registry.json`](registry.json) as `lastVerified` and
`verifiedBy`. **Unverified means untested, not broken.** It is recorded honestly rather than
assumed, and only `silva-skillsmith` may stamp it.

| Skill | Verified | Does |
|---|---|---|
| `silva-grill` | no | Grills a sprawling brief sharp, then writes a PRD in your voice |
| `silva-skillsmith` | 2026-07-31 | Turns finished work into a registered skill, and keeps the registry honest |
| `silva-lean` | 2026-07-31 | Audits what your setup costs in permanent context, using real usage telemetry |
| `silva-handoff` | 2026-07-31 | Durable session handoff, because /compact drops the *why* |
| `silva-tdd` | 2026-07-31 | Enforces RED-GREEN-REFACTOR, records the RED so GREEN cannot be faked |
| `silva-debug` | 2026-07-31 | Four-phase root-cause tracing with falsifiable hypotheses |
| `silva-cso` | 2026-07-31 | Security review, both scanners and the logic bugs they cannot see |
| `silva-qa` | 2026-07-02 | Drives a real browser through every flow, auto-writes regression tests |
| `silva-arch` | 2026-06-27 | One high-leverage, tested structural cut at a time |
| `silva-adapter` | 2026-07-02 | Any vendor behind a swappable adapter + facade |
| `silva-android-run` | 2026-07-25 | Boots an emulator, builds, installs, screenshots every screen |
| `silva-ship` | no | Pre-flight (incl. silva-cso), Vercel deploy, canary verify, rollback plan |
| `silva-frontendmaster` | no | Design director: vibe, tokens, brand board, then every screen against it |
| `silva-platform` | no | Scaffolds a thin-app + core-SDK monorepo with a tested core kit + forge |
| `silva-cms` | no | Headless CMS over HTTP, no lock-in |
| `silva-storage` | no | Swappable file storage (Supabase/R2/S3) behind Core.storage |
| `silva-payments` | no | Swappable payments with idempotency + webhook verify done right |
| `silva-notify` | no | Swappable email/SMS/push behind Core.notifications |
| `silva-cli` | no | Route prompts and image-gen to your installed AI CLIs, no API billing |
| `silva-radar` | no | Free-first internet research, turned into content/trend/lead signal |
| `silva-demo` | no | Authors a feature as HTML, renders a deterministic MP4 demo |
| `silva-post` | no | Posts to a channel via the best path, browser fallback when the API is blocked |
| `silva-gram` | no | Instagram photos into any app as self-hosted assets |
| `silva-spotify` | no | Spotify discography into any app as structured releases |
| `silva-motion` | no | A static image into a living, web-ready ambient hero video |
| `silva-android` | no | Native Android end to end, idea to running APK |
| `silva-android-scaffold` | no | Buildable Compose project from an app-manifest.json |
| `silva-android-design` | no | Compose design system + branded art via Higgsfield |
| `silva-mobbin` | no | Real shipped-app UI references mapped to named components |

The Plyaz-stack build skills compose: **silva-platform** (foundation + forge generator) feeds
**silva-adapter** (swappable vendors), which feeds **silva-cms / silva-storage / silva-payments /
silva-notify**. `forge` can scaffold a full-stack feature (`forge feature x`) and a vendor adapter
(`forge adapter sanity --for cms`).

## Contributing to this registry (the hard rule, now enforced)

Any reusable pattern built in any project also lands here. That rule used to be a preference
because nothing tested it. Now CI does:

```bash
node skills/silva-skillsmith/scripts/lint-skill.mjs --all   # drift, YAML, house rules, kit syntax
node scripts/check-frontmatter.mjs                          # real YAML parser, per SKILL.md
node scripts/sync-conventions.mjs --check                   # the spice travels
node scripts/build-registry-json.mjs                        # refresh r/
```

`lint --all` **fails** on a skill folder with no registry entry, a registry entry with no folder,
invalid YAML frontmatter, a description with no trigger phrases, em dashes used as punctuation, or
a kit script that does not parse.

To register a skill that already exists, without overwriting its body:

```bash
node skills/silva-skillsmith/scripts/forge-skill.mjs --entry-only \
  --name silva-foo --category build --blurb "One dense sentence."
```

### Why the frontmatter lint exists

`npx skills add` parses frontmatter with a real YAML parser and **silently skips** any SKILL.md
that throws. An unquoted description containing `": "` reads as a nested mapping and blows up. On
2026-07-31 that made `silva-cms` and `silva-motion` invisible to every public installer, and
nothing in the repo noticed. Both gates now catch it.

## Install over HTTP (no clone, no npx)

The registry publishes a static `r/` endpoint (`node scripts/build-registry-json.mjs`). Host it on
Vercel, then:

```bash
node install.mjs add silva-platform --from https://<your-host>/r
node install.mjs add --profile build --from https://<your-host>/r
```

`r/index.json` carries the catalogue, profiles, and CONVENTIONS, and each `r/<name>.json` carries
the skill's files.

## Installed integrations (composed, not duplicated)

These tools are installed system-wide and wired in. The skills above call them.

- **last30days** (Claude plugin) and **agent-reach** (skill) power `silva-radar`.
- **codebase-memory-mcp** (npm `-g`, registered MCP) powers `silva-arch`. Mission Control indexed.
- **gitleaks** and **semgrep** (via `uvx`) power `silva-cso`. Neither is required to be
  preinstalled; the runner degrades to `INCOMPLETE` rather than reporting a false clean.
- **headroom** (uv tool) is installed but the proxy is NOT wired: turning it on reroutes LLM
  traffic and needs an API key. Opt-in only.

## Roadmap

- Verify the remaining 19 skills and stamp them. Unverified is currently honest, not finished.
- Publish the `r/` endpoint to Vercel so HTTP install works without a host of your own.
- Clear the `silva-android-scaffold` docs backlog (`template/docs/ui-spec.md` carries most of the
  remaining non-prose em dash glyphs).
