# silva-skills

Ian's own Claude Code skill registry. The best ideas from the open-source skill repos
(mattpocock/skills, garrytan/gstack, heygen/hyperframes and more), reskinned in the Rex voice,
defaulted to Ian's stack, and wired into the workflows already running here. The skills version of
[studio-ui](https://github.com/I-N-SILVA/studio-ui): one source of truth, installable anywhere.

> New here or want the plain-English version? Read **[GUIDE-FOR-HUMANS.md](GUIDE-FOR-HUMANS.md)**:
> the whole Plyaz-stack (silva-platform/adapter/cms/storage/payments/notify + forge) explained
> with analogies, use cases, and examples. No jargon without a translation.

## What makes a skill "silva"
Every skill bundles [`CONVENTIONS.md`](CONVENTIONS.md) (the spice): Rex voice, no em dashes, PT-BR,
two-worlds wall, default stack (Next 14 + studio-ui + Vercel + Apify/Scrapling + One CLI + Mission
Control), and cross-links to existing skills instead of reinventing them. That file is why a generic
skill becomes one of Ian's.

## Install
```bash
node install.mjs list                 # see what's here
node install.mjs add silva-grill      # into ~/.claude/skills (global)
node install.mjs add all              # install everything
node install.mjs add silva-qa --project   # into ./.claude/skills for one repo
```
Restart Claude Code to pick them up. CONVENTIONS.md travels into each installed skill, so the spice
is self-contained.

## v1 skills
| Skill | Adapted from | Does |
|---|---|---|
| `silva-grill` | mattpocock grill-me + to-prd | Grills a sprawling brief sharp, then writes a PRD in your voice |
| `silva-qa` | gstack /qa | Drives a real browser through every flow, finds bugs, auto-writes regression tests |
| `silva-ship` | gstack /ship + /canary | Pre-flight, Vercel deploy, canary verify, rollback plan (gated on prod) |
| `silva-arch` | mattpocock improve-codebase-architecture | One high-leverage, tested structural cut at a time |
| `silva-demo` | heygen/hyperframes | Authors a product/feature as HTML, renders a deterministic MP4 demo |
| `silva-radar` | mvanhorn/last30days + Panniantong/agent-reach | Free-first internet research, turned into content/trend/competitor/lead signal |
| `silva-platform` | Plyaz monorepo (@plyaz/core) | Scaffolds a thin-app + core-SDK monorepo with a runnable, tested core kit + forge generator |
| `silva-adapter` | Plyaz monorepo (@plyaz/cms adapter layer) | Any vendor behind a swappable adapter + facade (circuit breaker, webhook verify, versioning) |
| `silva-cms` | Plyaz monorepo (strapi-cms) | Headless CMS over HTTP, no lock-in. Strapi adapter, mock, webhook, custom upload provider, block-renderer |
| `silva-storage` | Plyaz monorepo (Core.storage) | Swappable file storage (Supabase/R2/S3) behind Core.storage. Tested kit + signed URLs |
| `silva-payments` | Plyaz monorepo (Core.payments) | Swappable payments (Stripe) with idempotency + webhook verify done right. Tested kit |
| `silva-notify` | Plyaz monorepo (Core.notifications) | Swappable email/SMS/push behind Core.notifications. Mock with inspectable outbox |

The Plyaz-stack build skills compose: **silva-platform** (foundation + forge generator) feeds **silva-adapter** (swappable vendors), which feeds **silva-cms / silva-storage / silva-payments / silva-notify** (concrete Core.* providers). forge can scaffold a full-stack feature (`forge feature x`) and a vendor adapter (`forge adapter sanity --for cms`). The CMS block-renderer also ships as `content-block-renderer` in studio-ui.

## Install over HTTP (no clone)
The registry publishes a static `r/` endpoint (`node scripts/build-registry-json.mjs`). Host it on Vercel, then:
```bash
node install.mjs add silva-platform --from https://<your-host>/r
node install.mjs add all --from https://<your-host>/r
```
`r/index.json` carries the catalogue + CONVENTIONS, and each `r/<name>.json` carries the skill's files, so a remote install stays self-contained.

## Installed integrations (composed, not duplicated)
These tools are installed system-wide and wired to Claude Code. The skills above call them.
- **last30days** (Claude plugin) and **agent-reach** (skill) power `silva-radar`. Free-first reach across Reddit/X/YouTube/GitHub/HN/RSS/web.
- **codebase-memory-mcp** (npm `-g`, registered MCP + skill) powers `silva-arch`. Mission Control is indexed (3k+ nodes). Query the graph instead of reading files.
- **headroom** (uv tool) is installed but the proxy is NOT wired: turning it on reroutes Claude Code's LLM traffic and needs an API key. Opt-in only.

## Roadmap
- Publish a Vercel `/r/<name>.json` endpoint like studio-ui so any project installs over HTTP.
- Port more: a security-audit skill (gstack /cso), office-hours planning, a codebase-memory skill.
- Auto-sync rule (now live in ~/.claude/CLAUDE.md): any new reusable skill built in a project also lands here and gets pushed.
