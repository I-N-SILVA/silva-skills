---
name: silva-remix
description: Study viral posts from big accounts and remix their proven structure with your own proof. Use when the user says "my posts look shit", "content is generic", "get inspo", "remix viral posts", "what formats are working", "SLAY framework", "viral post formula", "study big accounts", "refresh the inspo library", or wants a per-platform format for LinkedIn, X, Reels or YouTube. Captures full posts and reels in the user's logged-in Chrome, compiles each into a skeleton (formula, hook template, beats, measured rhythm), and feeds skeletons into every drafter. NOT for trend research on a topic (silva-radar) or for publishing (silva-post).
---

# silva-remix

Proven structure, our proof. Hooks alone make generic posts; whole-post skeletons don't.

## Pipeline (Mission Control)
1. **Sources**: `config/inspo-sources.json`, verified handles per platform plus a `broken` list.
2. **Capture** (logged-in Chrome via Claude in Chrome; X may need a different connected browser):
   - LinkedIn `/in/<slug>/recent-activity/all/`: fire-and-forget scroll, wait ~10s, then run `scripts/lib/compiler/capture/linkedin-activity.js` logic. Key on `data-testid="expandable-text-box"`; the text is complete behind "… more".
   - X profile: `capture/x-profile.js` (parses article line layout + action-bar aria-label, collects per scroll tick).
   - Reels: read the `/reels/` grid for outlier multipliers (>= 2x), then `vidiq_watch_shortform_content` (10 credits) for a timestamped transcript, overlays and cut rate. Videos are blob streams, so no download is needed.
   - Extract out: JS results cap at ~1k chars. Accumulate in `sessionStorage`, dump into the page body, select all + copy, then `pbpaste` into `MIND/05-Content/Scraped-Inspiration/_dumps/`.
3. **Compile**: `node scripts/inspo-compile.mjs --import <dump> --platform <p> --brands ...` or `--inbox`. Counting is deterministic; the LLM maps the post onto `config/formats.json` formulas.
4. **Curate**: add a formula when several "other"s share a shape. Set `enabled:false` on news reactions and event posts (no transferable structure).
5. **Remix**: drafters call `remixBlock(platform, { brandId, world })`. threads maps to x, instagram/tiktok/shorts map to reels. The spirit world gets nothing.

## Operating it
- Ian types `/refresh-inspo` (command in `~/.claude/commands/`). `npm run inspo` shows health. The weekly `inspo-health` routine pings only when a platform is thin (under 12 live) or stale (no capture in 10 days). Human playbook: `MIND/05-Content/Inspo-System.md`.

## Rules
- Never copy the creator's story, numbers or phrasing. Every slot is filled with the user's verified material.
- Budget vidIQ credits. Say what you spent.
- `node scripts/inspo-compile.mjs --preview <platform>` shows exactly what a drafter will see.
