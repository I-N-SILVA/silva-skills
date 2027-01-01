<div align="center">

# silva-skills

**62 opinionated, context-lean agent skills for Claude Code, Codex, Cursor, Cline, and 50+ `SKILL.md`-compatible coding agents.**

<p>
  <a href="#quickstart">30s Install</a> ·
  <a href="#profiles-not-bloat">Context Budget</a> ·
  <a href="#featured-skills">Catalogue</a> ·
  <a href="GUIDE-FOR-HUMANS.md">Plain-English Guide</a> ·
  <a href="#ci-gates">CI Gates</a>
</p>

<p>
  <a href="https://github.com/I-N-SILVA/silva-skills/actions/workflows/lint.yml"><img src="https://github.com/I-N-SILVA/silva-skills/actions/workflows/lint.yml/badge.svg" alt="Lint CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/skills-62%20registered-2ea44f?style=flat-square" alt="62 Skills">
  <img src="https://img.shields.io/badge/standard-SKILL.md-black?style=flat-square" alt="SKILL.md Open Standard">
</p>

</div>

---

## Why silva-skills?

Most public skill dumps tell you to install 400 markdown files globally. Every globally installed skill burns permanent context tokens in every session whether it fires or not, blows past the ~1% skill-listing budget, and silently truncates your trigger table.

**silva-skills** takes the sharpest open-source workflows (`mattpocock/skills`, `garrytan/gstack`, `heygen/hyperframes`, `addyosmani/web-quality-skills`, `anthropics/skills`, and original runnable TypeScript/Node kits), strips corporate fluff, enforces CI lint gates on YAML frontmatter and script syntax, and defaults to **project-scoped lanes** with a built-in context-cost auditor.

| | silva-skills | Typical "Awesome Skills" Dump |
| :--- | :--- | :--- |
| **Install scope** | Project-scoped by default (`--profile <lane>`) | Global `add all` that taxes every session |
| **Context telemetry** | Built-in `node install.mjs cost` + `silva-lean` auditor | Blind token drain |
| **Runnable kits** | Ships zero-dep Node/TS scripts, adapters, and verifiers | Prose-only prompt walls |
| **Quality enforcement** | CI parses YAML frontmatter, AST-checks scripts, blocks drift | Broken YAML silently skipped by `npx skills` |

> Want the zero-jargon walkthrough of how the architecture skills compose? Read **[GUIDE-FOR-HUMANS.md](GUIDE-FOR-HUMANS.md)**.

## Quickstart

`SKILL.md` is an open format. Install any skill directly with zero clone into `.agents/skills/` across 56+ agents (Claude Code, Codex, Cursor, Cline, Amp, Antigravity):

```bash
npx skills add I-N-SILVA/silva-skills --list
npx skills add I-N-SILVA/silva-skills --skill silva-grill
npx skills add I-N-SILVA/silva-skills --skill silva-tdd,silva-debug,silva-qa --agent '*'
```

Or clone the registry to unlock **lane profiles** and the **context-cost calculator**:

```bash
git clone https://github.com/I-N-SILVA/silva-skills.git
cd silva-skills

node install.mjs list                        # all 62 skills + profiles + verification stamps
node install.mjs add silva-grill             # install into THIS project (default)
node install.mjs add --profile ship          # install a whole workflow lane
node install.mjs add --profile core --global # the only 4 skills worth paying for globally
node install.mjs cost                        # measure exact context token tax
```

## Profiles, Not Bloat

`add all` was deleted on purpose. Install only the lane your current repo needs:

| Profile | Skills Included | When to Use |
| :--- | :--- | :--- |
| `core` | `skillsmith`, `grill`, `frontendmaster`, `lean` | The only set worth installing `--global` |
| `build` | `platform`, `adapter`, `cms`, `storage`, `payments`, `notify` | Scaffolding SDK-first apps with swappable vendors |
| `ship` | `tdd`, `qa`, `cso`, `ship`, `post` | Pre-release testing, security scan, canary deploy |
| `research` | `radar`, `grill` | Live market/trend intel into a sharp PRD |
| `mobile` | `android`, `android-scaffold`, `android-design`, `android-run`, `mobbin` | Native Compose apps from brief to emulator screenshots |
| `context` | `lean`, `handoff`, `debug` | Keeping long multi-session builds cheap and sharp |

## Featured Skills

All **62 skills** are indexed in [`registry.json`](registry.json) with honest `lastVerified` stamps (`28/62` verified in live sessions; unverified means untested, never faked). Highlights:

| Skill | Category | What It Ships |
| :--- | :--- | :--- |
| `silva-grill` | Product | Interrogates a vague brief until sharp, then writes a build-ready PRD |
| `silva-lean` | Context | Reads real agent telemetry, ranks installed skills by token cost vs. actual fires |
| `silva-handoff` | Context | Scaffolds `docs/HANDOFF.md` from live git state + ruled-out paths before `/compact` |
| `silva-tdd` | Quality | Enforces RED-GREEN-REFACTOR; blocks GREEN until a genuine RED failure is recorded |
| `silva-debug` | Quality | Four-phase root-cause journal so the same wrong hypothesis is never tested twice |
| `silva-qa` | Quality | Drives a real browser through every route/flow and writes Vitest/Playwright regressions |
| `silva-cso` | Security | Runs `gitleaks`, `semgrep`, `npm audit`, plus a manual auth/tenant-isolation checklist |
| `silva-arch` | Architecture | Finds the highest-leverage structural mess, makes one clean cut, proves tests hold |
| `silva-platform` | Architecture | Scaffolds a thin-app + `@org/core` SDK monorepo with `forge` feature generators |
| `silva-adapter` | Architecture | Zero-dep TS kit (circuit breaker, proxy, webhook verify) making any vendor swappable |
| `silva-payments` / `cms` / `storage` / `notify` | Architecture | Production Stripe, Strapi/Sanity, R2/Supabase, and SendGrid/Twilio behind `Core.*` |
| `silva-frontendmaster` / `web-craft` / `immersive` | Design & Web | Token-first design systems, self-contained `design-system.html` boards, GSAP/Motion budgets |
| `silva-shopify` | Commerce | Shopify OS 2.0 theme-blocks patterns + custom verifier catching what `theme-check` misses |
| `silva-skillsmith` | Meta | Forges finished work into a linted, registered skill and blocks registry drift |

Run `node install.mjs list` or browse [`skills/`](skills/) for the full 62-skill catalogue (including book cover typography, SEO/CRO audits, local lead maps, Android Compose pipelines, and deterministic HTML-to-MP4 demos).

## Install Over HTTP (Static Registry Endpoint)

Every build compiles static JSON payloads into [`r/`](r/) (`r/index.json` + `r/<skill>.json`). Host on Vercel or raw GitHub to install without cloning:

```bash
node install.mjs add silva-platform --from https://raw.githubusercontent.com/I-N-SILVA/silva-skills/main/r
```

## CI Gates

Every PR and push to `main` runs [`.github/workflows/lint.yml`](.github/workflows/lint.yml):

```bash
node skills/silva-skillsmith/scripts/lint-skill.mjs --all   # registry sync, trigger phrases, house rules, JS syntax
node scripts/check-frontmatter.mjs                          # strict YAML parser check (catches silent npx skips)
node scripts/sync-conventions.mjs --check                   # guarantees CONVENTIONS.md travels with every skill
node scripts/build-registry-json.mjs                        # verifies r/ JSON payloads match skills/ on disk
```

Third-party vendored references are pinned by commit hash and audited in [`THIRD_PARTY.md`](THIRD_PARTY.md).

## License

MIT. See [LICENSE](LICENSE) and [THIRD_PARTY.md](THIRD_PARTY.md). Bookmarking for your agent setup? Drop a star at the top right so you can find it when your next build starts.
